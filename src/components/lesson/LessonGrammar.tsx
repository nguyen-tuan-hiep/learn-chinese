import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { animate, motionValue, useReducedMotion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { AISetup } from '@/components/settings/AISetup'
import { AnswerParts } from '@/components/chat/AnswerParts'
import { ChatThread } from '@/components/chat/ChatThread'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import { useMascotName } from '@/components/mascot/mascots'
import { AppIcon, type IconName } from '@/components/ui/AppIcon'
import { Card } from '@/components/ui/Button'
import { Disclosure } from '@/components/ui/Disclosure'
import { EASE } from '@/components/ui/motion'
import { Sheet } from '@/components/ui/Sheet'
import { grammarOf, pointText, sectionText, wholeText, type GrammarPoint } from '@/data/grammar'
import { lessonName } from '@/data/course'
import type { CourseLesson, Word } from '@/data/types'
import { chatParts } from '@/lib/chatParts'
import { ready, useGemini } from '@/lib/gemini'
import { useMediaQuery } from '@/lib/useMediaQuery'

/** Questions to tap about a point. */
const QUESTIONS: { icon: IconName; name: string; ask: string }[] = [
  { icon: 'book', name: 'In depth', ask: 'Giải thích kỹ hơn' },
  { icon: 'brush', name: 'Examples', ask: 'Cho thêm ví dụ' },
  { icon: 'cards', name: 'Mistakes', ask: 'Lỗi người Việt hay mắc' },
  { icon: 'target', name: 'Practice', ask: 'Cho bài tập luyện' },
]

/** The AI on one point: asked and answered here, kept as a chat of its own. Without a key, where to add one. */
function PointChat({ lesson, point, index, beside, onClose }: { lesson: CourseLesson; point: GrammarPoint; index: number; /** In the panel, not in a sheet. */ beside: boolean; onClose: () => void }) {
  useGemini()
  const name = useMascotName()
  return <div className={`flex flex-col gap-5 ${beside ? 'min-h-full' : 'min-h-[calc(var(--sheet-h)-3rem-env(safe-area-inset-bottom))]'}`}>
    {/* Kept at the top, with its way out, however long the answers. */}
    <div className={`flex items-center gap-3 sticky z-20 -mx-4 p-4 pb-3 ${beside ? '-top-4 -mt-4 border-b border-separator bg-(--card-fill)' : 'top-0 -mt-6 -mb-2 bg-linear-to-b from-paper from-80% to-transparent pt-6 sm:-mx-5 sm:-mt-7 sm:px-5'}`}>
      <LiveMascot pose="ai" size={56} />
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-title3 font-black">Ask {name}</h2>
        <p className="text-subhead font-semibold text-secondary-label">{point.title_vi}</p>
      </div>
      <button type="button" onClick={onClose} aria-label="Close" title="Close" className="grid size-10 shrink-0 cursor-pointer place-items-center self-start rounded-full hover:bg-fill"><AppIcon name="close" className="size-6" /></button>
    </div>
    {!ready() ? <>
      <p className="text-callout font-semibold text-secondary-label">Add a free Gemini API key, then ask {name} anything about this grammar point.</p>
      <AISetup brief />
    </> : <ChatThread id={`${lesson.id}-g${index}`} place="bottom-0" about={`${lessonName(lesson)}: ${point.title_vi} (${point.title})\n${wholeText(point)}`}
      empty={(ask) => <div className="space-y-3">{QUESTIONS.map((q) => <button key={q.name} type="button" onClick={() => ask(`${q.ask}: ${point.title_vi}`)} className="glass flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-3 text-left">
        <AppIcon name={q.icon} className="size-9" />
        <span className="min-w-0 flex-1"><span className="block text-subhead font-semibold text-secondary-label">{q.name}</span><span className="block text-headline font-extrabold">{q.ask}</span></span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-tertiary-label" strokeWidth={3} />
      </button>)}</div>} />}
  </div>
}

/** How far the panel is open, 0 to 1: the page's column, the cards and the panel all follow it, so they move as one. */
const opened = motionValue(0)
opened.on('change', (v) => document.getElementById('main-content')?.style.setProperty('--beside', String(v)))
/** Where the panel sticks, in px (its top-21): under the window's corner buttons. */
const PANEL_TOP = 84

/** A lesson's grammar, a card a point. The AI answers beside the cards in a wide window, in a sheet over them otherwise. */
export function LessonGrammar({ lesson, showPinyin, open }: { lesson: CourseLesson; showPinyin: boolean; open: (w: Word) => void }) {
  const [asking, setAsking] = useState<number | null>(null)
  // What the panel shows: still there while it slides shut.
  const [kept, setKept] = useState<number | null>(null)
  const wide = useMediaQuery('(min-width: 72rem)'), beside = wide && asking !== null
  const still = useReducedMotion()
  const grid = useRef<HTMLDivElement>(null)
  // The cards change width as the panel moves, which would push the page about: this part of it stays where it was.
  const anchor = useRef<{ el: Element; top: number } | null>(null)
  const hold = (el?: Element) => { anchor.current = el ? { el, top: el.getBoundingClientRect().top } : null }
  const close = useCallback(() => {
    hold([...(grid.current?.querySelectorAll('article') ?? [])].find((a) => a.getBoundingClientRect().bottom > PANEL_TOP))
    setAsking(null)
  }, [])
  const ask = (i: number, button: Element) => { if (!beside) hold(button); setAsking(i); setKept(i) }
  useEffect(() => {
    const at = anchor.current, from = opened.get()
    // Opened from the top of the lesson, the page also rolls up until the whole panel is in the window.
    const lift = beside ? Math.max(0, (grid.current?.getBoundingClientRect().top ?? 0) - PANEL_TOP) : 0
    const settle = () => {
      if (at?.el.isConnected) window.scrollBy({ top: at.el.getBoundingClientRect().top - at.top + (beside ? lift * opened.get() : 0), behavior: 'instant' })
    }
    settle()
    const run = animate(opened, beside ? 1 : 0, { duration: still || from === Number(beside) ? 0 : 0.4, ease: EASE, onUpdate: settle, onComplete: () => { if (!beside) setKept(null) } })
    return () => run.stop()
  }, [beside, still])
  // Left with the panel open: the page's column goes back to its own width.
  useEffect(() => () => { animate(opened, 0, { duration: 0.3 }) }, [])
  const points = grammarOf(lesson)
  if (!points.length) return <Card className="p-5 text-subhead text-secondary-label">The grammar of this lesson is coming soon.</Card>
  const chat = (i: number) => <PointChat key={i} lesson={lesson} point={points[i]} index={i} beside={wide} onClose={close} />
  return <div ref={grid} style={wide ? { gridTemplateColumns: 'minmax(0, 1fr) calc(var(--beside, 0) * var(--panel))', columnGap: 'calc(var(--beside, 0) * 1.25rem)' } : undefined}
    className={wide ? 'grid [--panel:22rem] xl:[--panel:26rem]' : ''}>
    <div className="min-w-0 space-y-5">
      <h2 className="pop-in font-display text-title3 font-black [--i:2]">{points.length} grammar point{points.length === 1 ? '' : 's'}</h2>
      {/* Hidden pinyin keeps its line, as on the word cards. */}
      <div role="list" className={`space-y-5 ${showPinyin ? '' : '[&_.font-pinyin]:invisible'}`}>{points.map((p, i) =>
        <article key={p.title_vi} role="listitem" style={{ '--i': 3 + Math.min(i, 8) } as CSSProperties} className="pop-in glass space-y-4 rounded-[26px]! p-[18px]">
          <header className="flex items-start gap-3">
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[#1cb0f6] text-callout font-extrabold tabular-nums text-white">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-title3 font-black">{p.title_vi}</h3>
              <p lang="zh-CN" className="font-han text-callout text-secondary-label">{p.title}</p>
            </div>
            <button type="button" onClick={(e) => ask(i, e.currentTarget)} aria-expanded={asking === i} aria-label={`Ask AI about ${p.title_vi}`} title="Ask AI"
              className="glass -mt-1 -mr-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full! transition-transform active:scale-90"><AppIcon name="ai" className="size-6" /></button>
          </header>
          <AnswerParts parts={chatParts(pointText(p))} onWord={open} />
          {/* The rest in depth, by title, so a lesson can still be looked over. */}
          {!!p.sections.length && <div className="divide-y-2 divide-(--card-edge) border-y-2 border-(--card-edge)">{p.sections.map((s) =>
            <Disclosure key={s.title} className="py-1" summary={<span className="block text-headline font-extrabold">{s.title}</span>}><div className="pt-1 pb-4"><AnswerParts parts={chatParts(sectionText(s))} onWord={open} /></div></Disclosure>)}</div>}
        </article>)}</div>
    </div>
    {/* As wide as it will be from the start, so its text doesn't move; its column uncovers it. */}
    {wide ? kept !== null && <div className="min-w-0 overflow-x-clip"><aside aria-label="Ask AI about this grammar point" style={{ opacity: 'var(--beside, 0)' }}
      className="glass sticky top-21 h-[calc(100dvh-7.5rem)] w-(--panel) overflow-y-auto overscroll-contain rounded-[26px]! p-4 [scrollbar-width:thin]">{chat(kept)}</aside></div>
      : <Sheet open={asking !== null} onClose={close} label="Ask AI about this grammar point" tall>{asking !== null && chat(asking)}</Sheet>}
  </div>
}
