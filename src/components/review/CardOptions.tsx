import { useEffect, useRef, useState } from 'react'
import { Check, Keyboard } from 'lucide-react'
import { AppIcon } from '@/components/ui/AppIcon'
import { useSettings } from '@/store/settings'

/** How the review card looks, from the top bar (iOS "Card options"); the schedule and ratings stay the same. */
export function CardOptions({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const { cardFront, typePinyin, set } = useSettings()
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent | KeyboardEvent) => { if (!(e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node))) return; setOpen(false) }
    addEventListener('pointerdown', close); addEventListener('keydown', close)
    return () => { removeEventListener('pointerdown', close); removeEventListener('keydown', close) }
  }, [open])
  const item = 'flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-left text-subhead font-semibold hover:bg-fill'
  const tick = (on: boolean) => <Check aria-hidden="true" className={`size-4 shrink-0 ${on ? '' : 'invisible'}`} strokeWidth={3} />
  return <span ref={box} className={className || 'relative'}>
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" aria-label="Card options" title="Card options"
      className="liquid-glass liquid-glass-clear grid size-[3.25rem] cursor-pointer place-items-center rounded-full"><AppIcon name="sliders" className="size-[1.625rem]" /></button>
    {open && <span role="menu" className="glass absolute right-0 top-full z-30 mt-2 flex w-56 flex-col rounded-2xl p-1.5">
      <span className="px-3 py-1.5 text-caption font-bold text-secondary-label">Card front</span>
      {([['hanzi', 'Chinese', '文'], ['meaning', 'Meaning', '≡']] as const).map(([v, label, mark]) =>
        <button key={v} type="button" role="menuitemradio" aria-checked={cardFront === v} onClick={() => set({ cardFront: v })} className={item}>
          {tick(cardFront === v)}<span className="flex-1">{label}</span><span aria-hidden="true" className="font-han text-secondary-label">{mark}</span>
        </button>)}
      <span className="my-1 h-px bg-separator" />
      <button type="button" role="menuitemcheckbox" aria-checked={typePinyin} onClick={() => set({ typePinyin: !typePinyin })} className={item}>
        {tick(typePinyin)}<span className="flex-1">Type pinyin</span><Keyboard aria-hidden="true" className="size-4 text-secondary-label" />
      </button>
    </span>}
  </span>
}
