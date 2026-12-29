import { Link, useSearchParams } from 'react-router-dom'
import { AppIcon } from '@/components/ui/AppIcon'
import { ready, useGemini } from '@/lib/gemini'

/** The Chat page's gear, top right (iOS top bar): shows or hides the AI settings, which the page opens on `?settings`. */
export function ChatSettings() {
  useGemini()
  const open = useSearchParams()[0].has('settings')
  if (!ready()) return null
  return <Link to={open ? '/chat' : '/chat?settings'} replace aria-label={open ? 'Close AI settings' : 'AI settings'} title="AI settings"
    className="liquid-glass liquid-glass-clear grid size-[3.25rem] cursor-pointer place-items-center rounded-full transition-transform active:scale-90"><AppIcon name="gear" className="size-[1.625rem]" /></Link>
}
