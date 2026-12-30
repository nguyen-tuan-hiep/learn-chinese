import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mark } from '@/components/ui/GlyphIcons'
import { Rise } from '@/components/ui/motion'
import { installed } from '@/lib/installed'

/** Not among the settings: those are backed up and synced, and each device is installed on its own. */
const KEY = 'baobao-install-dismissed'

/** In a browser tab, an invitation to install the app, until it is closed once. Settings › Install App keeps the steps. */
export function InstallCard() {
  const [shown, setShown] = useState(() => !installed() && !localStorage.getItem(KEY))
  if (!shown) return null
  return <Rise><aside aria-label="Install the app" className="glass relative flex items-center gap-3 rounded-[1.375rem] py-3 pr-2 pl-3.5">
    <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" className="size-12 shrink-0 rounded-[27%]" />
    <span className="min-w-0 flex-1">
      {/* The whole card is the link; only the close button is over it. */}
      <Link to="/settings/install" className="flex items-center gap-1 font-display text-headline font-black after:absolute after:inset-0 after:rounded-[1.375rem]">Install the app<Mark name="chevron" className="size-4 text-tertiary-label" /></Link>
      <span className="mt-0.5 block text-footnote font-semibold text-secondary-label">Full screen, from its own icon, even offline.</span>
    </span>
    <button type="button" aria-label="Close" title="Close" onClick={() => { localStorage.setItem(KEY, '1'); setShown(false) }}
      className="relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-tertiary-label hover:text-label"><Mark name="cross" className="size-4" /></button>
  </aside></Rise>
}
