import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AppIcon } from './AppIcon'

/** True on a page under another (/lesson/:id, /settings/:page, the Pinyin chart…): it shows a back button, not the menu. */
export const isSubpage = (pathname: string, search: string) => pathname.split('/').filter(Boolean).length > 1 || new URLSearchParams(search).get('tab') === 'chart'

/**
 * A subpage's top row, as the iOS navigation bar: back at the left, the page's own buttons at the right.
 * On a phone it takes the place of the menu bar (the layout hides that on subpages) and stays at the top.
 */
export function BackBar({ to, label, onBack, children }: { to?: string; label: string; onBack?: () => void; children?: ReactNode }) {
  const cls = 'liquid-glass liquid-glass-clear grid size-[3.25rem] cursor-pointer place-items-center rounded-full transition-transform active:scale-90'
  const icon = <AppIcon name="back" className="size-7" />
  return <div className="z-20 flex items-center justify-between gap-3 max-md:sticky max-md:top-0 max-md:mt-3 max-md:h-[calc(4.5rem+env(safe-area-inset-top))] max-md:pt-[env(safe-area-inset-top)]">
    {to ? <Link to={to} aria-label={label} title={label} className={cls}>{icon}</Link>
      : <button type="button" onClick={onBack} aria-label={label} title={label} className={cls}>{icon}</button>}
    {children}
  </div>
}
