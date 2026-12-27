import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowUp, ChevronRight, Square, Trash2 } from 'lucide-react'
import { LargeTitle } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { AppIcon } from '@/components/ui/AppIcon'
import { Baobao } from '@/components/mascot/Baobao'
import { SpeakButton } from '@/components/hanzi/SpeakButton'
import {
  chatParts, chatTitle, getChats, getKey, getModel, listModels, ready, reply, saveChats, setKey, setModel, useGemini,
  type Chat, type ChatKind, type Example, type Message,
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
  const [draft, setDraft] = useState('')
  const [tpl, setTpl] = useState<Starter | null>(null)
  const [focused, setFocused] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const send = () => {
    const t = draft.trim()
    if (!t || busy) return
    onSend(tpl ? question(tpl, t) : t, tpl?.kind ?? 'free'); setDraft(''); setTpl(null)
  }
  return <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] z-10 md:bottom-4">
    {starters && focused && !draft && !tpl && <div className="glass mb-2 flex flex-col rounded-3xl p-2">
      {STARTERS.map((t) => <button key={t.kind} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setTpl(t); field.current?.focus() }}
        className="cursor-pointer rounded-xl px-3 py-2 text-left text-callout font-bold text-tint-text hover:bg-fill">{shown(t)}</button>)}
    </div>}
    <form onSubmit={(e) => { e.preventDefault(); send() }} className="glass flex flex-wrap items-end gap-2 rounded-3xl p-2 pl-4">
      {/* The template being filled: its words around the field, ✕ to go back to a free question. */}
      {tpl && <span className="flex w-full items-center gap-2 pt-1 text-callout font-bold text-tint-text">
        <span className="min-w-0 flex-1 truncate">{shown(tpl)}</span>
        <button type="button" onClick={() => setTpl(null)} aria-label="Clear template" className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full bg-fill text-secondary-label">✕</button>
      </span>}
      <textarea ref={field} rows={1} value={draft} onChange={(e) => setDraft(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }}
        placeholder={tpl ? tpl.hint : 'Ask Baobao…'} aria-label={tpl ? shown(tpl) : 'Ask Baobao'} className="focus-visible:outline-none field-sizing-content max-h-40 min-h-10 flex-1 resize-none bg-transparent py-2 text-body font-semibold outline-none" />
      {busy
        ? <button type="button" onClick={onStop} aria-label="Stop" className="chunky grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-white [--edge:var(--danger-edge)] [--face:var(--color-danger)]"><Square className="size-4 fill-current" /></button>
        : <button type="submit" disabled={!draft.trim()} aria-label="Send" className="chunky cta grid size-10 shrink-0 cursor-pointer place-items-center rounded-full disabled:opacity-40"><ArrowUp className="size-5" strokeWidth={3} /></button>}
    </form>
  </div>
}

export function ChatPage() {
  useGemini()
  const navigate = useNavigate()
  const [settings, setSettings] = useState(false)
  const chats = getChats()
  const start = (text: string, kind: ChatKind) => { const id = newId(); navigate(`/chat/${id}`, { state: { ask: text, kind } }) }
  // At least a screen tall, so the ask box sits at the bottom as on iOS.
  return <div className="mx-auto flex min-h-[calc(100dvh-14rem)] w-full min-w-0 flex-col gap-6 pt-6 pb-10 sm:pt-8 md:pt-0 md:min-h-[calc(100dvh-6rem)]">
    <LargeTitle eyebrow="Ask anything about Chinese" title="Chat" mood="thinking" aside={ready() && <button type="button" onClick={() => setSettings(!settings)} aria-label="AI settings" aria-expanded={settings} className="cursor-pointer"><AppIcon name="gear" className="size-9" /></button>} />
    {!ready() || settings
      ? <>
        {!ready() && <div className="flex flex-col items-center gap-2 py-2 text-center">
          <Baobao mood="thinking" className="size-28" />
          <h2 className="font-display text-title2 font-black">Chat with Baobao</h2>
          <p className="max-w-md text-callout font-semibold text-secondary-label">Add a free Gemini API key, then ask Baobao anything about Chinese.</p>
        </div>}
        <AISetup onDone={() => setSettings(false)} />
      </>
      : <>
        {chats.length > 0 && <h2 className="font-display text-title3 font-black">Recent</h2>}
        <div className="-mt-3 space-y-2.5">
          {chats.map((c) => <div key={c.id} className="glass flex items-center rounded-2xl">
            <Link to={`/chat/${c.id}`} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1"><span className="block truncate text-headline font-bold">{chatTitle(c)}</span>
                <span className="block text-footnote text-secondary-label">{new Date(c.updated).toLocaleDateString()} · {c.messages.length} messages</span></span>
              <ChevronRight aria-hidden="true" className="size-4 text-tertiary-label" />
            </Link>
            <button type="button" aria-label={`Delete “${chatTitle(c)}”`} onClick={() => { if (confirm('Delete this chat?')) saveChats(chats.filter((x) => x.id !== c.id)) }}
              className="mr-2 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-secondary-label hover:bg-fill hover:text-danger-text"><Trash2 className="size-4" /></button>
          </div>)}
        </div>
        {!chats.length && <div className="flex flex-col items-center gap-2 py-6 text-center"><Baobao mood="happy" className="size-24" /><p className="text-callout font-semibold text-secondary-label">Ask your first question below.</p></div>}
        <div className="mt-auto"><AskBox onSend={start} starters /></div>
      </>}
  </div>
}

/** **bold** in Baobao's prose. */
const prose = (t: string) => t.split(/(\*\*[^*]+\*\*)/).map((s, i) => s.startsWith('**') ? <b key={i} className="font-extrabold">{s.slice(2, -2)}</b> : <Fragment key={i}>{s}</Fragment>)

function Sentence({ ex, big = false }: { ex: Example; big?: boolean }) {
  return <div className="flex items-start gap-3">
    <div className="min-w-0 flex-1">
      <p lang="zh-CN" className={`font-han ${big ? 'text-2xl' : 'text-xl'}`}>{ex.hanzi}</p>
      <p className="font-pinyin text-subhead font-semibold text-tint-text">{ex.pinyin}</p>
      <p className="text-subhead text-secondary-label">{ex.vi}</p>
    </div>
    <SpeakButton text={ex.hanzi} size="sm" />
  </div>
}

function Bubble({ m, writing = false }: { m: Message; writing?: boolean }) {
  if (m.fromUser) return <div className="ml-auto max-w-[85%] rounded-3xl rounded-br-lg bg-tint-soft px-4 py-2.5 text-body font-semibold whitespace-pre-wrap text-label shadow-[inset_0_0_0_2px_var(--seg-edge),0_3px_0_var(--seg-edge)]">{m.text}</div>
  const parts = chatParts(m.text, writing)
  const box = (children: ReactNode, key: number) => <div key={key} className="glass rounded-2xl p-3.5">{children}</div>
  return <div className="flex max-w-[92%] items-start gap-2.5">
    <Baobao mood="happy" className="size-10 shrink-0" />
    <div className="min-w-0 flex-1 space-y-2.5 pt-1 text-body leading-relaxed">
      {parts.map((p, i) => p.kind === 'text' ? <p key={i} className="whitespace-pre-wrap">{prose(p.text)}</p>
        : p.kind === 'card' ? box(<Sentence ex={p.ex} />, i)
        : p.kind === 'reading' ? box(<div className="space-y-3">{p.lines.map((ex, j) => <Sentence key={j} ex={ex} />)}</div>, i)
        : <p key={i} className="animate-pulse text-secondary-label">…</p>)}
      {m.sections?.map((x, i) => box(<div className="space-y-2.5">
        <div className="flex items-start gap-3"><div className="min-w-0 flex-1">
          <p lang="zh-CN" className="font-han text-2xl font-bold">{x.head}</p>
          {x.pinyin && <p className="font-pinyin text-subhead font-bold text-tint-text">{x.pinyin}</p>}
        </div>{/^[\p{Script=Han}，。？！、]+$/u.test(x.head) && <SpeakButton text={x.head} size="sm" />}</div>
        <p className="text-subhead font-semibold text-secondary-label">{x.note}</p>
        {x.examples.map((ex, j) => <div key={j} className="border-t-2 border-separator pt-2.5"><Sentence ex={ex} /></div>)}
      </div>, 100 + i))}
      {m.examples?.map((ex, i) => box(<Sentence ex={ex} big />, 200 + i))}
      {!m.text && !m.sections && !m.examples && <p className="animate-pulse text-secondary-label">Baobao is thinking…</p>}
    </div>
  </div>
}

export function ChatThreadPage() {
  useGemini()
  const { id = '' } = useParams()
  const location = useLocation()
  const [answer, setAnswer] = useState<string | null>(null)
  const [error, setError] = useState('')
  const stop = useRef<AbortController | null>(null)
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
  return <div className="mx-auto flex w-full min-w-0 flex-col gap-5 pt-6 pb-10 sm:pt-8 md:pt-0">
    <Link to="/chat" className="inline-flex items-center gap-1 self-start text-subhead font-bold text-tint-text"><AppIcon name="back" className="size-5" />Chat</Link>
    <div className="space-y-5">
      {chat.messages.map((m) => <Bubble key={m.id} m={m} />)}
      {answer !== null && <Bubble m={message(false, answer)} writing />}
      {error && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-danger-soft px-4 py-3 text-subhead font-semibold text-danger-text">
        <AppIcon name="warning" className="size-6" /><span className="min-w-0 flex-1">{error}</span>
        {last?.fromUser && <Button size="sm" variant="secondary" onClick={() => void ask(last.text, last.kind, chat.messages.slice(0, -1))}>Ask again</Button>}
      </div>}
      <div ref={end} />
    </div>
    <AskBox onSend={(t, k) => void ask(t, k)} busy={answer !== null} onStop={() => stop.current?.abort()} />
  </div>
}
