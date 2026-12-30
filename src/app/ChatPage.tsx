import { useState, type CSSProperties } from 'react'
import { useMascotName } from '@/components/mascot/mascots'
import { BackBar } from '@/components/ui/BackBar'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Mark } from '@/components/ui/GlyphIcons'
import { LargeTitle } from '@/components/ui/PageHeader'
import { askFirst } from '@/components/ui/Confirm'
import { AppIcon, type IconName } from '@/components/ui/AppIcon'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import { Corner } from '@/components/ui/Corner'
import { AISetup } from '@/components/settings/AISetup'
import { ChatSettings } from '@/components/chat/ChatSettings'
import { AskBox, ChatThread } from '@/components/chat/ChatThread'
import {
  chatTitle, getChats, ready, saveChats, useGemini, type ChatKind,
} from '@/lib/gemini'

/* Chat with Baobao (the iOS app's Chat tab): a box to ask, the kept chats under the title, each chat on its own page. */

/** Whole questions to tap, in place of the chats while there are none: one for each way Baobao answers. */
const EXAMPLES: { icon: IconName; name: string; ask: string; kind: ChatKind }[] = [
  { icon: 'book', name: 'Meaning', ask: 'Giải thích từ 缘分', kind: 'explain' },
  { icon: 'cards', name: 'Compare', ask: 'Phân biệt 想 và 要', kind: 'compare' },
  { icon: 'target', name: 'Usage', ask: 'Cách dùng 把', kind: 'usage' },
  { icon: 'brush', name: 'Examples', ask: 'Đặt câu với 已经', kind: 'sentences' },
  { icon: 'translate', name: 'Translate', ask: '“Hôm nay trời đẹp quá” nói bằng tiếng Trung thế nào?', kind: 'translate' },
  { icon: 'lessons', name: 'Dialogue', ask: 'Viết một đoạn hội thoại gọi món ở nhà hàng', kind: 'free' },
]
/** "Today at 14:05", or "3 Jan, 14:05" (iOS chat row). */
const when = (at: number) => {
  const d = new Date(at), time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? `Today at ${time}` : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`
}
/** The circle that shows whether a row is picked (iOS PickMark). */
const PickMark = ({ on }: { on: boolean }) => <span aria-hidden="true" className={`grid size-6.5 shrink-0 place-items-center rounded-full ${on ? 'bg-tint-text text-white' : 'border-2 border-tertiary-label'}`}>{on && <Mark name="tick" className="size-3.5" />}</span>
const newId = () => crypto.randomUUID()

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
  // Picking chats to delete several at once, as on iOS.
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const select = (on: boolean) => { setSelecting(on); setPicked(new Set()) }
  const all = picked.size === chats.length
  const toggle = (id: string) => setPicked((was) => { const now = new Set(was); if (!now.delete(id)) now.add(id); return now })
  const remove = async (ids: ReadonlySet<string>) => {
    const n = ids.size
    if (!await askFirst({ title: n === 1 ? 'Delete this chat?' : n === chats.length ? 'Delete all chats?' : `Delete ${n} chats?`, text: n === 1 ? 'Its messages can’t be brought back.' : 'Their messages can’t be brought back.', yes: 'Delete', danger: true })) return
    saveChats(getChats().filter((c) => !ids.has(c.id))); select(false)
  }
  // See COLUMN: from the title down.
  return <div className={`${COLUMN} relative min-h-[calc(100dvh-9.5rem-env(safe-area-inset-top))] space-y-5 pt-3 sm:pt-4 md:pt-0`}>
    <Corner><ChatSettings /></Corner>
    <LargeTitle eyebrow="Ask anything about Chinese" title="Chat" pose="ai" />
    {!ready() || settings
      ? <>
        {!ready() && <div className="flex flex-col items-center gap-2 py-2 text-center">
          <LiveMascot pose="searching" size={110} />
          <h2 className="font-display text-title2 font-black">Chat with {name}</h2>
          <p className="max-w-md text-callout font-semibold text-secondary-label">Add a free Gemini API key, then ask {name} anything about Chinese.</p>
        </div>}
        <div className="pop-in"><AISetup brief={!ready()} onDone={() => navigate('/chat', { replace: true })} /></div>
      </>
      : <>
        <div className="mb-4 flex items-center justify-between gap-3 pt-2">
          <h2 className="section-title">{chats.length ? 'Recent' : 'Try asking'}</h2>
          {chats.length > 0 && <span className="flex items-center gap-2.5">
            <span aria-live="polite" className="text-footnote font-bold tabular-nums text-secondary-label">{selecting ? `${picked.size} of ${chats.length}` : chats.length}</span>
            <button type="button" onClick={() => select(!selecting)} className="-my-2 min-h-11 cursor-pointer text-headline font-extrabold text-tint-text">{selecting ? 'Done' : 'Select'}</button>
          </span>}
        </div>
        <div className="space-y-3">
          {!chats.length && EXAMPLES.map((e) => <button key={e.kind} type="button" onClick={() => start(e.ask, e.kind)} className="glass flex w-full cursor-pointer items-center gap-3.5 rounded-[1.625rem] px-4 py-3.5 text-left">
            <AppIcon name={e.icon} className="mx-[3px] size-[2.125rem]" />
            <span className="min-w-0 flex-1"><span className="block text-subhead font-semibold text-secondary-label">{e.name}</span><span className="mt-0.5 block text-headline font-extrabold">{e.ask}</span></span>
            <Mark name="chevron" className="size-4 shrink-0 text-tertiary-label" />
          </button>)}
          {chats.map((c) => {
            const on = picked.has(c.id), row = 'flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 py-3.5 pl-4 text-left'
            const body = <>
              <AppIcon name="ai" className="mx-[3px] size-[2.125rem]" />
              <span className="min-w-0 flex-1"><span className="line-clamp-2 text-headline font-extrabold">{chatTitle(c)}</span>
                <span className="mt-0.5 block truncate text-subhead font-semibold tabular-nums text-secondary-label">{when(c.updated)} · {c.messages.length} {c.messages.length === 1 ? 'message' : 'messages'}</span></span>
            </>
            return <div key={c.id} style={{ '--tint': '#1cb0f6' } as CSSProperties} className={`glass flex items-center rounded-[1.625rem] ${on ? 'glass-tint [--tint-mix:16%]' : ''}`}>
              {selecting
                ? <button type="button" aria-pressed={on} onClick={() => toggle(c.id)} className={`${row} pr-4`}>{body}<PickMark on={on} /></button>
                : <>
                  <Link to={`/chat/${c.id}`} className={row}>{body}</Link>
                  <button type="button" aria-label={`Delete “${chatTitle(c)}”`} onClick={() => void remove(new Set([c.id]))}
                    className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-secondary-label hover:bg-fill hover:text-danger-text"><AppIcon name="trash" className="size-6" /></button>
                  <Mark name="chevron" className="mr-4 ml-1 size-4 shrink-0 text-tertiary-label" />
                </>}
            </div>
          })}
        </div>
        {selecting
          ? <div className="liquid-glass liquid-glass-clear sticky bottom-[calc(5.25rem+var(--dock-gap))] z-10 mt-auto flex items-center justify-between rounded-full p-1.5 text-headline font-bold md:bottom-4">
            <button type="button" onClick={() => setPicked(all ? new Set() : new Set(chats.map((c) => c.id)))} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full pr-3 pl-1.5"><PickMark on={all} />{all ? 'Deselect All' : 'Select All'}</button>
            <button type="button" disabled={!picked.size} onClick={() => void remove(picked)} className="min-h-11 cursor-pointer rounded-full bg-danger px-4.5 tabular-nums text-white disabled:cursor-default disabled:bg-fill disabled:text-tertiary-label">Delete{picked.size > 0 && ` ${picked.size}`}</button>
          </div>
          : <AskBox onSend={start} starters />}
      </>}
  </div>
}

export function ChatThreadPage() {
  useGemini()
  const { id = '' } = useParams()
  // A chat opened from the Chat page's box asks its first question at once.
  const first = useLocation().state as { ask?: string; kind?: ChatKind } | null
  if (!ready()) return <Navigate to="/chat" replace />
  return <div className={`${COLUMN} min-h-[calc(100dvh-5rem)] gap-5`}>
    <BackBar to="/chat" label="Back to Chat" />
    <ChatThread id={id} first={first} />
  </div>
}
