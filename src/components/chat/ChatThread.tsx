import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Square } from 'lucide-react'
import { Mark } from '@/components/ui/GlyphIcons'
import { AnswerParts, Listen, Sentence } from '@/components/chat/AnswerParts'
import { StrokeOrderGuide } from '@/components/hanzi/StrokeOrder'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import { useMascotName } from '@/components/mascot/mascots'
import { AppIcon } from '@/components/ui/AppIcon'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import type { Word } from '@/data/types'
import { chatParts } from '@/lib/chatParts'
import { getChats, reply, saveChats, useGemini, type Chat, type ChatKind, type Message } from '@/lib/gemini'

/* One conversation with Baobao: what was said and the box to ask. On the Chat page, and beside a lesson's grammar. */

/** A question with a blank (iOS ChatView.Template): the words around it, and how the answer is shaped. */
interface Starter { kind: ChatKind; lead: string; tail?: string; list?: boolean; quote?: boolean; hint: string }
const STARTERS: Starter[] = [
  { kind: 'explain', lead: 'Giải thích từ', hint: '学习' },
  { kind: 'compare', lead: 'Phân biệt', list: true, hint: '想, 要' },
  { kind: 'usage', lead: 'Cách dùng', hint: '因为' },
  { kind: 'sentences', lead: 'Đặt câu với', hint: '喜欢' },
  { kind: 'translate', lead: '', tail: 'nói bằng tiếng Trung thế nào?', quote: true, hint: 'Tôi đói rồi' },
]
const shown = (t: Starter) => [t.lead, t.list ? '___ và ___' : '___', t.tail].filter(Boolean).join(' ')
/** The question once the blank is filled: a list reads "A, B và C", a sentence goes in quotes. */
function question(t: Starter, fill: string) {
  const f = t.list ? fill.split(/[,，、]/).map((x) => x.trim()).filter(Boolean) : [fill.trim()]
  let middle = f.length < 2 ? f.join('') : `${f.slice(0, -1).join(', ')} và ${f.at(-1)}`
  if (t.quote && middle) middle = `“${middle}”`
  return [t.lead, middle, t.tail].filter(Boolean).join(' ')
}
const message = (fromUser: boolean, text: string, kind?: ChatKind): Message => ({ id: crypto.randomUUID(), fromUser, text, date: Date.now(), kind })

/** The box under a page that asks Baobao: the starters while it is empty, the field and Send. */
export function AskBox({ onSend, busy, onStop, starters = false, place = 'bottom-[calc(5.25rem+var(--dock-gap))] md:bottom-4' }: { onSend: (text: string, kind: ChatKind) => void; busy?: boolean; onStop?: () => void; starters?: boolean; /** Where it sticks: over the tab bar, unless told. */ place?: string }) {
  const name = useMascotName()
  const [draft, setDraft] = useState('')
  const [tpl, setTpl] = useState<Starter | null>(null)
  const [focused, setFocused] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const send = () => {
    const t = draft.trim()
    if (!t || busy) return
    onSend(tpl ? question(tpl, t) : t, tpl?.kind ?? 'free'); setDraft(''); setTpl(null)
  }
  return <div className={`sticky z-10 mt-auto ${place}`}>
    {starters && focused && !draft && !tpl && <div className="liquid-glass liquid-glass-clear relative mb-2 flex flex-col rounded-3xl p-2">
      {STARTERS.map((t) => <button key={t.kind} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setTpl(t); field.current?.focus() }}
        className="cursor-pointer rounded-xl px-3 py-2 text-left text-callout font-bold text-tint-text hover:bg-fill">{shown(t)}</button>)}
    </div>}
    <form onSubmit={(e) => { e.preventDefault(); send() }} className="liquid-glass liquid-glass-clear relative flex flex-wrap items-end gap-2 rounded-3xl p-2 pl-4">
      {/* The template being filled: its words around the field, ✕ to go back to a free question. */}
      {tpl && <span className="flex w-full items-center gap-2 pt-1 text-callout font-bold text-tint-text">
        <span className="min-w-0 flex-1 truncate">{shown(tpl)}</span>
        <button type="button" onClick={() => setTpl(null)} aria-label="Clear template" className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full bg-fill text-secondary-label">✕</button>
      </span>}
      <textarea ref={field} rows={1} value={draft} onChange={(e) => setDraft(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }}
        placeholder={tpl ? tpl.hint : `Ask ${name}…`} aria-label={tpl ? shown(tpl) : `Ask ${name}`} className="field-sizing-content max-h-40 min-h-10 flex-1 resize-none bg-transparent py-2 text-body font-semibold" />
      {busy
        ? <button type="button" onClick={onStop} aria-label="Stop" className="chunky grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-white [--edge:var(--danger-edge)] [--face:var(--color-danger)]"><Square className="size-4 fill-current" /></button>
        : <button type="submit" disabled={!draft.trim()} aria-label="Send" className="chunky cta grid size-10 shrink-0 cursor-pointer place-items-center rounded-full disabled:opacity-40"><Mark name="arrow" className="-rotate-90 size-5" /></button>}
    </form>
  </div>
}

/** What is said, under the picture of who says it, so the bubble has the page's whole width. The learner's is blue, on the right. */
function Said({ mine = false, children }: { mine?: boolean; children: ReactNode }) {
  const edge = mine ? '[--card-edge:color-mix(in_srgb,#1cb0f6_50%,var(--card-fill))]' : ''
  const face = mine ? 'bg-[color-mix(in_srgb,#1cb0f6_16%,var(--card-fill))]' : 'bg-(--card-fill)'
  return <div className={`flex flex-col gap-3 ${mine ? 'items-end' : 'items-stretch'}`}>
    {mine ? <AppIcon name="me" className="mr-3 size-9" /> : <LiveMascot mood="happy" size={40} className="ml-3" />}
    <div className={`relative max-w-full min-w-16 rounded-[1.25rem] border-2 border-(--card-edge) px-4 py-3 shadow-[0_4px_0_var(--card-edge)] ${edge} ${face}`}>
      {/* The tail: a square turned on its corner, outlined on its two outer sides. */}
      <span aria-hidden="true" className={`absolute -top-[9px] size-4 rotate-45 border-t-2 border-l-2 border-(--card-edge) ${face} ${mine ? 'right-5' : 'left-5'}`} />
      {children}
    </div>
  </div>
}

function Bubble({ m, writing = false, onWord }: { m: Message; writing?: boolean; onWord?: (w: Word) => void }) {
  const name = useMascotName()
  const parts = useMemo(() => (m.fromUser ? [] : chatParts(m.text, writing)), [m, writing])
  if (m.fromUser) return <Said mine><p className="text-body font-semibold whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</p></Said>
  return <Said>
    {!m.text && !m.sections && !m.examples && <p className="animate-pulse text-body text-secondary-label">{name} is thinking…</p>}
    <AnswerParts parts={parts} onWord={onWord} />
    {/* Kept from when a template's answer had a fixed shape. */}
    {m.sections?.map((x, i) => <div key={i} className="glass mt-4 space-y-2.5 rounded-2xl p-3.5">
      <div className="flex items-start gap-3"><div className="min-w-0 flex-1">
        <p lang="zh-CN" className="font-han text-2xl">{x.head}</p>
        {x.pinyin && <p className="font-pinyin text-subhead font-bold text-tint-text">{x.pinyin}</p>}
      </div>{/^[\p{Script=Han}，。？！、]+$/u.test(x.head) && <Listen text={x.head} />}</div>
      <p className="text-subhead font-semibold text-secondary-label">{x.note}</p>
      {x.examples.map((ex, j) => <Sentence key={j} ex={ex} onWord={onWord} />)}
    </div>)}
    {m.examples?.map((ex, i) => <div key={i} className="mt-4"><Sentence ex={ex} onWord={onWord} /></div>)}
  </Said>
}

/**
 * The conversation kept as `id`. `first` is asked at once in a new one; `about` is the text a lesson's chat is about, told to
 * the AI with every question; `empty` is shown until something is asked.
 */
export function ChatThread({ id, first, about, empty, place }: {
  id: string; first?: { ask?: string; kind?: ChatKind } | null; about?: string; empty?: (ask: (text: string) => void) => ReactNode; place?: string
}) {
  useGemini()
  const [answer, setAnswer] = useState<string | null>(null)
  const [error, setError] = useState('')
  const stop = useRef<AbortController | null>(null)
  // A course word tapped in an answer.
  const [word, setWord] = useState<Word | null>(null)
  const closeWord = useCallback(() => setWord(null), [])
  const writing = useMemo(() => (answer === null ? null : message(false, answer)), [answer])
  const end = useRef<HTMLDivElement>(null)
  const chat: Chat = getChats().find((c) => c.id === id) ?? { id, messages: [], updated: Date.now() }

  const ask = async (text: string, kind: ChatKind = 'free', before = chat.messages, on = before.length ? undefined : about) => {
    setError('')
    const asked = { ...chat, messages: [...before, { ...message(true, text, kind), about: on }], updated: Date.now() }
    saveChats([asked, ...getChats().filter((c) => c.id !== id)])
    const ctl = new AbortController(); stop.current = ctl
    setAnswer('')
    try {
      const answer = await reply(asked.messages, setAnswer, ctl.signal, kind)
      const now = getChats().find((c) => c.id === id) ?? asked
      saveChats([{ ...now, messages: [...now.messages, answer], updated: Date.now() }, ...getChats().filter((c) => c.id !== id)])
    } catch (e) {
      if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : String(e))
    } finally { setAnswer(null); stop.current = null }
  }

  useEffect(() => {
    if (first?.ask && !chat.messages.length) { history.replaceState({ ...history.state, usr: null }, ''); void ask(first.ask, first.kind) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // `nearest`: beside a lesson only the panel scrolls, not the page behind it.
  useEffect(() => { if (chat.messages.length) end.current?.scrollIntoView({ block: 'nearest' }) }, [chat.messages.length, answer])

  const last = chat.messages.at(-1)
  return <>
    {!chat.messages.length && empty?.((text) => void ask(text))}
    <div className="space-y-5">
      {chat.messages.map((m) => <Bubble key={m.id} m={m} onWord={setWord} />)}
      {writing && <Bubble m={writing} writing onWord={setWord} />}
      {error && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-danger-soft px-4 py-3 text-subhead font-semibold text-danger-text">
        <AppIcon name="warning" className="size-6" /><span className="min-w-0 flex-1">{error}</span>
        {last?.fromUser && <Button size="sm" variant="secondary" onClick={() => void ask(last.text, last.kind, chat.messages.slice(0, -1), last.about)}>Ask again</Button>}
      </div>}
      {/* Followed while an answer is written: kept clear of the ask box and the tab bar. */}
      <div ref={end} className={place ? 'scroll-mb-24' : 'scroll-mb-44 md:scroll-mb-24'} />
    </div>
    <AskBox onSend={(t, k) => void ask(t, k)} busy={answer !== null} onStop={() => stop.current?.abort()} place={place} />
    <Sheet open={!!word} onClose={closeWord} label={word ? `How to write ${word.hanzi}` : 'How to write'} tall>
      {word && <StrokeOrderGuide key={word.id} hanzi={word.hanzi} pinyin={word.pinyin} meaning={word.meaning} wordId={word.id} onClose={closeWord} />}
    </Sheet>
  </>
}
