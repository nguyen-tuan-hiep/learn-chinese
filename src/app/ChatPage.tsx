import { useMascotName } from '@/components/mascot/mascots'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BackBar } from '@/components/ui/BackBar'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowUp, ChevronRight, Square } from 'lucide-react'
import { LargeTitle } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { AppIcon, type IconName } from '@/components/ui/AppIcon'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import { Corner } from '@/components/ui/Corner'
import { ChatSettings } from '@/components/chat/ChatSettings'
import { AnswerParts, Listen, Sentence } from '@/components/chat/AnswerParts'
import { StrokeOrderGuide } from '@/components/hanzi/StrokeOrder'
import { Sheet } from '@/components/ui/Sheet'
import type { Word } from '@/data/types'
import { chatParts } from '@/lib/chatParts'
import {
  chatTitle, getChats, getKey, getModel, listModels, ready, reply, saveChats, setKey, setModel, useGemini,
  type Chat, type ChatKind, type Message,
} from '@/lib/gemini'

/* Chat with Baobao (the iOS app's Chat tab): a box to ask, the kept chats under the title, each chat on its own page. */

/** A question with a blank (iOS ChatView.Template): the words around it, and how the answer is shaped. */
interface Starter { kind: ChatKind; lead: string; tail?: string; list?: boolean; quote?: boolean; hint: string }
const STARTERS: Starter[] = [
  { kind: 'explain', lead: 'Giải thích từ', hint: '学习' },
  { kind: 'compare', lead: 'Phân biệt', list: true, hint: '想, 要' },
  { kind: 'usage', lead: 'Cách dùng', hint: '因为' },
  { kind: 'sentences', lead: 'Đặt câu với', hint: '喜欢' },
  { kind: 'translate', lead: '', tail: 'nói bằng tiếng Trung thế nào?', quote: true, hint: 'Tôi đói rồi' },
]
/** Whole questions to tap, in place of the chats while there are none: one for each way Baobao answers. */
const EXAMPLES: { icon: IconName; name: string; ask: string; kind: ChatKind }[] = [
  { icon: 'book', name: 'Meaning', ask: 'Giải thích từ 缘分', kind: 'explain' },
  { icon: 'cards', name: 'Compare', ask: 'Phân biệt 想 và 要', kind: 'compare' },
  { icon: 'target', name: 'Usage', ask: 'Cách dùng 把', kind: 'usage' },
  { icon: 'brush', name: 'Examples', ask: 'Đặt câu với 已经', kind: 'sentences' },
  { icon: 'translate', name: 'Translate', ask: '“Hôm nay trời đẹp quá” nói bằng tiếng Trung thế nào?', kind: 'translate' },
  { icon: 'lessons', name: 'Dialogue', ask: 'Viết một đoạn hội thoại gọi món ở nhà hàng', kind: 'free' },
]
const shown = (t: Starter) => [t.lead, t.list ? '___ và ___' : '___', t.tail].filter(Boolean).join(' ')
/** The question once the blank is filled: a list reads "A, B và C", a sentence goes in quotes. */
function question(t: Starter, fill: string) {
  const f = t.list ? fill.split(/[,，、]/).map((x) => x.trim()).filter(Boolean) : [fill.trim()]
  let middle = f.length < 2 ? f.join('') : `${f.slice(0, -1).join(', ')} và ${f.at(-1)}`
  if (t.quote && middle) middle = `“${middle}”`
  return [t.lead, middle, t.tail].filter(Boolean).join(' ')
}
const newId = () => crypto.randomUUID()
const message = (fromUser: boolean, text: string, kind?: ChatKind): Message => ({ id: newId(), fromUser, text, date: Date.now(), kind })

/** The Gemini key and model, kept in this browser. */
export function AISetup({ onDone }: { onDone?: () => void }) {
  useGemini()
  const [key, setDraft] = useState(getKey())
  const [models, setModels] = useState<string[]>(getModel() ? [getModel()] : [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = async () => {
    setBusy(true); setError('')
    try {
      const list = await listModels(key.trim())
      if (!list.length) throw new Error('This key reaches no Gemini Flash model.')
      setKey(key); setModels(list)
      if (!list.includes(getModel())) setModel(list[0])
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  return <section className="glass rounded-card space-y-4 p-5">
    <div className="flex items-center gap-3"><AppIcon name="key" className="size-8" /><h2 className="font-display text-title3 font-black">Gemini API key</h2></div>
    <p className="text-subhead text-secondary-label">Free from <a className="font-bold text-tint-text underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a>. It stays in this browser and is sent only to Google.</p>
    <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void load() }}>
      <input type="password" autoComplete="off" value={key} onChange={(e) => setDraft(e.target.value)} placeholder="AIza…" aria-label="Gemini API key"
        className="min-h-11 min-w-0 flex-1 rounded-2xl border-2 border-(--card-edge) bg-(--card-fill) px-4 text-body outline-none focus:border-(--seg-edge)" />
      <Button type="submit" disabled={busy || !key.trim()}>{busy ? 'Checking…' : 'Save'}</Button>
    </form>
    {error && <p role="alert" className="text-subhead font-semibold text-danger-text">{error}</p>}
    {models.length > 0 && <label className="flex flex-wrap items-center gap-3 text-subhead font-bold">Model
      <select value={getModel()} onChange={(e) => setModel(e.target.value)} className="min-h-10 rounded-xl border-2 border-(--card-edge) bg-(--card-fill) px-3 font-semibold">
        {models.map((m) => <option key={m}>{m}</option>)}
      </select>
    </label>}
    {getKey() && <div className="flex gap-2">
      {onDone && ready() && <Button variant="secondary" size="sm" onClick={onDone}>Done</Button>}
      <Button variant="ghost" size="sm" onClick={() => { setKey(''); setDraft(''); setModels([]) }}>Remove key</Button>
    </div>}
  </section>
}

/** The box under a page that asks Baobao: the starters while it is empty, the field and Send. */
function AskBox({ onSend, busy, onStop, starters = false }: { onSend: (text: string, kind: ChatKind) => void; busy?: boolean; onStop?: () => void; starters?: boolean }) {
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
  return <div className="sticky mt-auto bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] z-10 md:bottom-4">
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
        placeholder={tpl ? tpl.hint : `Ask ${name}…`} aria-label={tpl ? shown(tpl) : `Ask ${name}`} className="focus-visible:outline-none field-sizing-content max-h-40 min-h-10 flex-1 resize-none bg-transparent py-2 text-body font-semibold outline-none" />
      {busy
        ? <button type="button" onClick={onStop} aria-label="Stop" className="chunky grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-white [--edge:var(--danger-edge)] [--face:var(--color-danger)]"><Square className="size-4 fill-current" /></button>
        : <button type="submit" disabled={!draft.trim()} aria-label="Send" className="chunky cta grid size-10 shrink-0 cursor-pointer place-items-center rounded-full disabled:opacity-40"><ArrowUp className="size-5" strokeWidth={3} /></button>}
    </form>
  </div>
}

/**
 * Both Chat pages end exactly where the ask box sticks (the negative margin takes back the layout's room below) and are at
 * least a screen tall, so the box stays in one place however long the page is and wherever it is scrolled.
 */
const COLUMN = 'mx-auto flex w-full min-w-0 flex-col max-md:-mb-9 md:-mb-13 md:min-h-[calc(100dvh-6.25rem)]'

export function ChatPage() {
  const name = useMascotName()
  useGemini()
  const navigate = useNavigate()
  const settings = useSearchParams()[0].has('settings')
  const chats = getChats()
  const start = (text: string, kind: ChatKind) => { const id = newId(); navigate(`/chat/${id}`, { state: { ask: text, kind } }) }
  // See COLUMN: from the title down.
  return <div className={`${COLUMN} relative min-h-[calc(100dvh-9.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] gap-6 pt-3 sm:pt-4 md:pt-0`}>
    <Corner><ChatSettings /></Corner>
    <LargeTitle eyebrow="Ask anything about Chinese" title="Chat" pose="ai" />
    {!ready() || settings
      ? <>
        {!ready() && <div className="flex flex-col items-center gap-2 py-2 text-center">
          <LiveMascot pose="searching" size={110} />
          <h2 className="font-display text-title2 font-black">Chat with {name}</h2>
          <p className="max-w-md text-callout font-semibold text-secondary-label">Add a free Gemini API key, then ask {name} anything about Chinese.</p>
        </div>}
        <div className="pop-in"><AISetup onDone={() => navigate('/chat', { replace: true })} /></div>
      </>
      : <>
        <h2 className="font-display text-title3 font-black">{chats.length ? 'Recent' : 'Try asking'}</h2>
        <div className="-mt-3 space-y-3">
          {!chats.length && EXAMPLES.map((e) => <button key={e.kind} type="button" onClick={() => start(e.ask, e.kind)} className="glass flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-3 text-left">
            <AppIcon name={e.icon} className="size-9" />
            <span className="min-w-0 flex-1"><span className="block text-subhead font-semibold text-secondary-label">{e.name}</span><span className="block text-headline font-extrabold">{e.ask}</span></span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-tertiary-label" strokeWidth={3} />
          </button>)}
          {chats.map((c) => <div key={c.id} className="glass flex items-center rounded-2xl">
            <Link to={`/chat/${c.id}`} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1"><span className="block truncate text-headline font-bold">{chatTitle(c)}</span>
                <span className="block text-footnote text-secondary-label">{new Date(c.updated).toLocaleDateString()} · {c.messages.length} messages</span></span>
              <ChevronRight aria-hidden="true" className="size-4 text-tertiary-label" />
            </Link>
            <button type="button" aria-label={`Delete “${chatTitle(c)}”`} onClick={() => { if (confirm('Delete this chat?')) saveChats(chats.filter((x) => x.id !== c.id)) }}
              className="mr-2 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-secondary-label hover:bg-fill hover:text-danger-text"><AppIcon name="trash" className="size-6" /></button>
          </div>)}
        </div>
        <AskBox onSend={start} starters />
      </>}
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

export function ChatThreadPage() {
  useGemini()
  const { id = '' } = useParams()
  const location = useLocation()
  const [answer, setAnswer] = useState<string | null>(null)
  const [error, setError] = useState('')
  const stop = useRef<AbortController | null>(null)
  // A course word tapped in an answer.
  const [word, setWord] = useState<Word | null>(null)
  const closeWord = useCallback(() => setWord(null), [])
  const writing = useMemo(() => (answer === null ? null : message(false, answer)), [answer])
  const end = useRef<HTMLDivElement>(null)
  const chat: Chat = getChats().find((c) => c.id === id) ?? { id, messages: [], updated: Date.now() }

  const ask = async (text: string, kind: ChatKind = 'free', before = chat.messages) => {
    setError('')
    const asked = { ...chat, messages: [...before, message(true, text, kind)], updated: Date.now() }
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

  // A chat opened from the Chat page's box asks its first question at once.
  const first = location.state as { ask?: string; kind?: ChatKind } | null
  useEffect(() => {
    if (first?.ask && !chat.messages.length) { history.replaceState({ ...history.state, usr: null }, ''); void ask(first.ask, first.kind) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [chat.messages.length, answer])

  if (!ready()) return <Navigate to="/chat" replace />
  const last = chat.messages.at(-1)
  return <div className={`${COLUMN} min-h-[calc(100dvh-5rem-env(safe-area-inset-bottom))] gap-5`}>
    <BackBar to="/chat" label="Back to Chat" />
    <div className="space-y-5">
      {chat.messages.map((m) => <Bubble key={m.id} m={m} onWord={setWord} />)}
      {writing && <Bubble m={writing} writing onWord={setWord} />}
      {error && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-danger-soft px-4 py-3 text-subhead font-semibold text-danger-text">
        <AppIcon name="warning" className="size-6" /><span className="min-w-0 flex-1">{error}</span>
        {last?.fromUser && <Button size="sm" variant="secondary" onClick={() => void ask(last.text, last.kind, chat.messages.slice(0, -1))}>Ask again</Button>}
      </div>}
      {/* Followed while an answer is written: kept clear of the ask box and the tab bar. */}
      <div ref={end} className="scroll-mb-44 md:scroll-mb-24" />
    </div>
    <AskBox onSend={(t, k) => void ask(t, k)} busy={answer !== null} onStop={() => stop.current?.abort()} />
    <Sheet open={!!word} onClose={closeWord} label={word ? `How to write ${word.hanzi}` : 'How to write'} tall>
      {word && <StrokeOrderGuide key={word.id} hanzi={word.hanzi} pinyin={word.pinyin} meaning={word.meaning} wordId={word.id} onClose={closeWord} />}
    </Sheet>
  </div>
}
