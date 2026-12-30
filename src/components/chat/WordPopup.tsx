import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Listen } from '@/components/chat/AnswerParts'
import type { Word } from '@/data/types'

/**
 * What a course word tapped in an AI answer means, in a small popup by it (iOS WordPopup). Not the word's sheet: that has an
 * AI answer of its own, so sheets piled up.
 */
export function useWordPopup() {
  const [tapped, setTapped] = useState<{ word: Word; at: Element } | null>(null)
  const show = useCallback((word: Word, at: Element) => setTapped({ word, at }), [])
  const close = useCallback(() => setTapped(null), [])
  return { show, popup: tapped && <WordPopup key={tapped.word.id} {...tapped} close={close} /> }
}

function WordPopup({ word, at, close }: { word: Word; at: Element; close: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = box.current!, from = at.getBoundingClientRect()
    const { offsetWidth: w, offsetHeight: h } = el, edge = 12
    el.style.left = `${Math.max(edge, Math.min(from.left + from.width / 2 - w / 2, document.documentElement.clientWidth - w - edge))}px`
    el.style.top = `${from.top - h - 10 > edge ? from.top - h - 10 : from.bottom + 10}px`
  }, [at])
  useEffect(() => {
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) close() }
    // Before a sheet's own listener: Esc closes the popup, not what is under it.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close() } }
    // The focus too: a celebration takes it when it comes up.
    const events = ['pointerdown', 'scroll', 'focusin'] as const
    events.forEach((e) => document.addEventListener(e, outside, true)); document.addEventListener('keydown', onKey, true)
    return () => { events.forEach((e) => document.removeEventListener(e, outside, true)); document.removeEventListener('keydown', onKey, true) }
  }, [close])
  // Over a sheet (z-40), under questions and celebrations (z-50 and up).
  return createPortal(<div ref={box} role="status"
    className="glass fixed z-[45] flex w-max max-w-[min(17rem,calc(100vw-1.5rem))] animate-[fade_0.15s_ease-out] items-center gap-2.5 rounded-2xl! bg-(--card-fill) py-[7px] pr-1.5 pl-3.5 text-label">
    <span lang="zh-CN" className="shrink-0 font-han text-[1.625rem] leading-tight">{word.hanzi}</span>
    <span className="min-w-0 flex-1"><span className="block font-pinyin text-subhead font-bold text-tint-text">{word.pinyin}</span>
      <span className="block text-footnote font-semibold text-secondary-label">{word.meaning}</span></span>
    <Listen text={word.hanzi} size="size-8.5" />
  </div>, document.body)
}
