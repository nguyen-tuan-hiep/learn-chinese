import { useRef, useState } from 'react'
import { AppIcon } from '@/components/ui/AppIcon'
import { PopMenu, useDismiss } from '@/components/ui/PopMenu'
import { BOOKS } from '@/data/course'
import { printWorksheet } from '@/lib/worksheet'

/** The Lessons page's printer (iOS top bar): a writing-practice sheet for a whole level. */
export function PrintMenu() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useDismiss(open, () => setOpen(false), box)
  return <div ref={box} className="relative">
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" aria-label="Print writing practice for a level" title="Print writing practice"
      className="liquid-glass liquid-glass-clear grid size-[3.25rem] cursor-pointer place-items-center rounded-full transition-transform active:scale-90"><AppIcon name="printer" className="size-[1.625rem]" /></button>
    <PopMenu open={open} className="glass absolute right-0 top-full z-30 mt-2 flex w-56 flex-col rounded-2xl">
      <span className="px-3 py-1.5 text-caption font-bold text-secondary-label">Writing practice for a whole level</span>
      {BOOKS.map((b) => <button key={b.id} type="button" role="menuitem" onClick={() => { setOpen(false); printWorksheet(b.lessons) }}
        className="min-h-11 cursor-pointer rounded-xl px-3 text-left text-subhead font-semibold hover:bg-fill">{b.name} · {b.lessons.length} lessons</button>)}
    </PopMenu>
  </div>
}
