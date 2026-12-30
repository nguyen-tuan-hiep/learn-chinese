import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useSettings } from '@/store/settings'
import { AppIcon, type IconName } from './AppIcon'
import { Corner } from './Corner'

/** True on a page under another (/lesson/:id, /settings/:page, the Pinyin chart…): it shows a back button, not the menu. */
export const isSubpage = (pathname: string, search: string) => pathname.split('/').filter(Boolean).length > 1 || new URLSearchParams(search).get('tab') === 'chart'

/**
 * A subpage's top row, as the iOS navigation bar: back at the left, the page's own buttons at the right.
 * On a phone it takes the place of the menu bar (the layout hides that on subpages) and stays at the top; on iPad and desktop
 * its two ends are the window's top corners.
 */
export function BackBar({ to, label, icon, onBack, children }: { to?: string; label: string; /** The page's own, in the bar's middle on phones. */ icon?: IconName; onBack?: () => void; children?: ReactNode }) {
  const collapsed = useSettings((s) => s.sidebarCollapsed)
  const cls = 'liquid-glass liquid-glass-clear grid size-[3.25rem] cursor-pointer place-items-center rounded-full transition-transform active:scale-90'
  const arrow = <AppIcon name="back" className="size-7" />
  const back = to ? <Link to={to} aria-label={label} title={label} className={cls}>{arrow}</Link>
    : <button type="button" onClick={onBack} aria-label={label} title={label} className={cls}>{arrow}</button>
  return <>
    <div className="sticky top-0 z-20 mt-3 mb-0 flex h-[calc(4.5rem+env(safe-area-inset-top))] items-center justify-between gap-3 pt-[env(safe-area-inset-top)] md:hidden">{back}{icon && <AppIcon name={icon} className="absolute left-1/2 size-[1.875rem] -translate-x-1/2" />}{children}</div>
    {createPortal(<div className={`fixed top-4 z-30 transition-[left] duration-200 motion-reduce:transition-none max-md:hidden ${collapsed ? 'left-[7.25rem]' : 'left-[18.25rem]'}`}>{back}</div>, document.body)}
    {children && <Corner>{children}</Corner>}
  </>
}
