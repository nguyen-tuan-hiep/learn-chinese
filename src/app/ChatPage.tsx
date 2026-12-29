import { useMascotName } from '@/components/mascot/mascots'
import { BackBar } from '@/components/ui/BackBar'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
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
  // See COLUMN: from the title down.
  return <div className={`${COLUMN} relative min-h-[calc(100dvh-9.5rem-env(safe-area-inset-top))] gap-6 pt-3 sm:pt-4 md:pt-0`}>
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
            <button type="button" aria-label={`Delete “${chatTitle(c)}”`} onClick={async () => { if (await askFirst({ title: 'Delete this chat?', text: 'Its messages can’t be brought back.', yes: 'Delete', danger: true })) saveChats(getChats().filter((x) => x.id !== c.id)) }}
              className="mr-2 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-secondary-label hover:bg-fill hover:text-danger-text"><AppIcon name="trash" className="size-6" /></button>
          </div>)}
        </div>
        <AskBox onSend={start} starters />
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
