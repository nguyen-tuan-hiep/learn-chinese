import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { CSSProperties } from 'react'
import { Check, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSettings } from '@/store/settings'
import { checkPinyin, numbersToMarks } from '@/lib/pinyin'
import { ready, useGemini } from '@/lib/gemini'
import { WordAISheet } from '@/components/hanzi/StrokeOrder'
import { AppIcon } from '@/components/ui/AppIcon'
import { SpeakButton } from '@/components/hanzi/SpeakButton'
import { Pinyin } from '@/components/hanzi/Pinyin'
import { spring } from '@/components/ui/motion'
import type { ReviewWord } from '@/lib/courseModel'

// The next card rises from just behind; the old one flies off to the side, above it.
const slide = {
  enter: { opacity: 0.6, x: 0, y: 12, scale: 0.95, zIndex: 1 },
  center: { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0, zIndex: 1 },
  exit: (dir: number) => ({ opacity: 0, x: dir * -140, rotate: dir * -6, zIndex: 2 }),
}
const fade = { enter: { opacity: 0 }, center: { opacity: 1 }, exit: { opacity: 0 } }

// Both faces lie in one grid cell, so the card is as tall as the taller one: a long meaning is never cut off, and a flip doesn't resize it.
const faceClass = 'glass relative flex min-w-0 flex-col [grid-area:1/1] overflow-hidden rounded-[2.25rem]! [corner-shape:round]! p-5 [backface-visibility:hidden] sm:p-6'
// `inert` is valid HTML but missing from React 18 typings.
const inertProps = (on: boolean) => (on ? ({ inert: '' } as object) : {})

/** The word explained by AI, in a sheet over the card (iOS AIButton). Only with a Gemini key set. */
function AskButton({ card }: { card: ReviewWord }) {
  useGemini()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  if (!ready()) return null
  // Clicks stay here: those in the sheet reach the card too, through React, and would turn it over.
  return <span className="contents" onClick={(e) => e.stopPropagation()}>
    <button type="button" aria-label="Explain with AI" title="Explain with AI" onClick={() => setOpen(true)}
      style={{ '--face': '#ce82ff', '--edge': '#a568cc' } as CSSProperties} className="chunky grid size-11 shrink-0 cursor-pointer place-items-center rounded-[32%] text-white">
      <AppIcon name="aiGlyph" className="size-6" />
    </button>
    <WordAISheet word={card} open={open} onClose={close} />
  </span>
}

function Face({ card, revealed, reduce, onFlip }: { card: ReviewWord; revealed: boolean; reduce: boolean | null; onFlip: () => void }) {
  const front = useSettings((s) => s.cardFront), typing = useSettings((s) => s.typePinyin)
  // Typed pinyin, per card (this face is made anew for each one); digits become tone marks as they are typed.
  const [typed, setTyped] = useState('')
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => { if (typing && !revealed) { const id = setTimeout(() => field.current?.focus({ preventScroll: true }), 350); return () => clearTimeout(id) } }, [typing, revealed])
  const verdict = typed ? checkPinyin(typed, card.pinyin) : null
  // Reduced motion: no rotation, the two faces cross-fade instead.
  const faceTransition = reduce ? { duration: 0.2 } : spring.smooth
  return <motion.div
    initial={false}
    animate={reduce ? { rotateY: 0 } : { rotateY: revealed ? 180 : 0 }}
    transition={spring.smooth}
    className="relative grid grid-cols-1 [transform-style:preserve-3d]">
    <motion.div initial={false} animate={reduce ? { opacity: revealed ? 0 : 1 } : undefined} transition={faceTransition}
      aria-hidden={revealed} {...inertProps(revealed)} className={faceClass}>
      {/* As iOS: the word alone, large; or its meaning, to recall the word from. */}
      {front === 'meaning'
        ? <p className="flex flex-1 items-center justify-center gap-2 px-2 text-center font-display text-[1.875rem] font-black text-balance md:text-[2.625rem]">{card.meaning}{card.emoji && <span aria-hidden="true" className="text-4xl">{card.emoji}</span>}</p>
        : <span lang="zh-CN" className="font-han flex flex-1 items-center justify-center px-2 text-center text-8xl leading-tight text-label data-[long=true]:text-7xl sm:text-9xl" data-long={card.hanzi.length > 3}>{card.hanzi}</span>}
      {typing && <input ref={field} value={typed} onChange={(e) => setTyped(numbersToMarks(e.target.value))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onFlip() } }}
        aria-label="Type pinyin" placeholder="Type pinyin" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done"
        className="min-h-12 w-full rounded-full border-[2.5px] border-(--card-edge) bg-fill px-4 text-center font-pinyin text-title3" />}
    </motion.div>
    <motion.div initial={false} animate={reduce ? { opacity: revealed ? 1 : 0 } : undefined} transition={faceTransition}
      aria-hidden={!revealed} {...inertProps(!revealed)}
      className={`${faceClass} ${reduce ? '' : '[transform:rotateY(180deg)]'}`}>
      <div className="group flex flex-1 flex-col items-center justify-center gap-2.5 text-center data-[long=true]:gap-2" data-long={card.meaning.length > 32}>
        <span lang="zh-CN" className="font-han text-[3.25rem] leading-tight text-label group-data-[long=false]:sm:text-7xl group-data-[long=false]:md:text-8xl">{card.hanzi}</span>
        <Pinyin plain text={card.pinyin} className="font-pinyin text-[1.75rem] font-bold text-tint-text group-data-[long=false]:sm:text-4xl group-data-[long=false]:md:text-[2.75rem]" />
        {typed && <p className="flex items-center gap-1.5 font-pinyin text-callout font-semibold text-tertiary-label" aria-label={`You typed ${typed}, ${verdict === 'correct' ? 'correct' : 'wrong'}`}>
          You typed: {typed}{verdict === 'correct' ? <Check aria-hidden="true" className="size-4 text-success" strokeWidth={3.5} /> : <X aria-hidden="true" className="size-4 text-[#ff4b4b]" strokeWidth={3.5} />}
        </p>}
        <p className="max-w-full text-title3 font-semibold text-secondary-label text-pretty [overflow-wrap:anywhere] group-data-[long=false]:sm:text-title1">{card.meaning}{card.emoji && <span aria-hidden="true" className="ml-1.5 inline-block align-[-0.12em] text-2xl leading-none">{card.emoji}</span>}</p>
        <div className="mt-1 flex gap-3"><SpeakButton text={card.hanzi} size="md" /><AskButton card={card} /></div>
      </div>
    </motion.div>
  </motion.div>
}

/**
 * The flashcard (iOS Flashcard): the front shows the word alone, the back its reading, meaning and keys to hear it or ask AI.
 * On a wide screen it takes the height the page leaves (`--around`, set by the page), up to iOS's 520.
 * A tap turns it (the web answers with the buttons, not by swiping). Moving to another card slides it in.
 */
export function FlashCard({ card, revealed, direction, isNew, onFlip }: { card: ReviewWord; revealed: boolean; direction: number; isNew?: boolean; onFlip: () => void }) {
  const reduce = useReducedMotion()
  return <div className="relative grid min-h-[280px] grid-cols-1 [perspective:1400px] md:min-h-[clamp(280px,calc(100dvh-var(--around)),520px)]">
    <AnimatePresence mode="popLayout" custom={direction} initial={false}>
      {/* A tap anywhere on the card flips it, both ways; its own buttons (speaker) keep their action.
          Keyboard users flip with Space or the flip button below the card. */}
      <motion.div key={card.id} custom={direction} variants={reduce ? fade : slide} initial="enter" animate="center" exit="exit" transition={spring.smooth}
        onClick={(e) => { if (!(e.target as HTMLElement).closest('button, a, input, summary')) onFlip() }}
        className="relative grid grid-cols-1 cursor-pointer select-none [-webkit-tap-highlight-color:transparent]">
        {/* Inside the sliding card, outside the flip, so it travels with its card and stays readable on both faces. */}
        {isNew && <span className="absolute -top-2 right-4 z-10 rounded-full bg-tint-soft px-3 py-1 text-caption font-extrabold text-tint-text shadow-[inset_0_0_0_2px_var(--seg-edge)]">New word</span>}
        <Face card={card} revealed={revealed} reduce={reduce} onFlip={onFlip} />
      </motion.div>
    </AnimatePresence>
  </div>
}
