import { PopMenu, useDismiss } from '@/components/ui/PopMenu'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Mark } from '@/components/ui/GlyphIcons'
import { COLLECTION_MARKS, type MarkName } from '@/components/ui/marks'
import { Sheet } from '@/components/ui/Sheet'
import { AppIcon } from '@/components/ui/AppIcon'
import { addList, DEFAULT_LIST, inLists, saveTo, useLists, useSavedRow } from '@/lib/saved'

/** The colours a collection can take, keyed as on iOS (its system colours). */
export const COLLECTION_COLORS: Record<string, string> = {
  red: '#ff3b30', orange: '#ff9500', yellow: '#ffcc00', green: '#34c759', mint: '#00c7be', teal: '#30b0c7',
  blue: '#007aff', indigo: '#5856d6', purple: '#af52de', pink: '#ff2d55', brown: '#a2845e', gray: '#8e8e93',
}

const isMark = (icon = ''): icon is keyof typeof COLLECTION_MARKS => icon in COLLECTION_MARKS

/** A collection's icon as on iOS: white on a solid tile with a darker lower edge, or plain ink on grey when it has no colour. Unknown icons fall back. */
export function CollectionIcon({ icon, color, size = 40 }: { icon?: string; color?: string; size?: number }) {
  const tint = color?.startsWith('#') ? color : COLLECTION_COLORS[color ?? '']
  return <span aria-hidden="true" className="grid shrink-0 place-items-center"
    style={{ width: size, height: size, borderRadius: size * 0.3, color: tint ? '#fff' : 'var(--color-label)', background: tint ?? 'var(--color-fill)',
      boxShadow: `0 ${size * 0.07}px 0 ${tint ? `color-mix(in srgb, ${tint} 78%, #000)` : 'var(--color-separator)'}` }}>
    <Mark name={isMark(icon) ? icon : 'folder'} style={{ width: size * 0.6, height: size * 0.6 }} />
  </span>
}

/** Names a collection and picks its colour and icon: a new one, or one being edited. */
export function CollectionEditor({ open, title, initial, onClose, onDone }: {
  open: boolean; title: string; initial?: { name: string; icon?: string; color?: string }; onClose: () => void
  onDone: (name: string, icon: string, color?: string) => void
}) {
  const [name, setName] = useState(''), [icon, setIcon] = useState('folder'), [color, setColor] = useState<string | undefined>()
  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? ''); setIcon(isMark(initial?.icon) ? initial.icon : 'folder')
    setColor(initial?.color && COLLECTION_COLORS[initial.color] ? initial.color : undefined)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const clean = name.trim()
  const done = () => { if (clean) { onDone(clean, icon, color); onClose() } }
  return <Sheet open={open} onClose={onClose} label={title}>
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); done() }}>
      <header className="flex items-center gap-3">
        <button type="button" onClick={onClose} aria-label="Cancel" className="glass-thin grid size-11 cursor-pointer place-items-center rounded-full text-secondary-label hover:text-label"><Mark name="cross" className="size-4" /></button>
        <h2 className="flex-1 text-center text-headline font-semibold">{title}</h2>
        <button type="submit" disabled={!clean} aria-label="Done" className="ink-pill grid size-11 cursor-pointer place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-40"><Mark name="tick" className="size-5" /></button>
      </header>
      <div className="glass flex flex-col items-center gap-4 rounded-card p-5">
        <CollectionIcon icon={icon} color={color} size={76} />
        <input autoFocus={!initial} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" aria-label="Name" maxLength={60}
          className="w-full rounded-2xl bg-fill px-4 py-3 text-center text-title3 font-semibold placeholder:text-tertiary-label" />
      </div>
      <section>
        <h3 className="mb-2 px-1 text-subhead font-medium text-secondary-label">Color</h3>
        <div role="radiogroup" aria-label="Color" className="glass grid grid-cols-7 gap-2 rounded-card p-4">
          {[undefined, ...Object.keys(COLLECTION_COLORS)].map((key) => <button key={key ?? 'none'} type="button" role="radio" aria-checked={key === color}
            aria-label={key ? key[0].toUpperCase() + key.slice(1) : 'No color'} onClick={() => setColor(key)}
            className={`mx-auto grid size-10 cursor-pointer place-items-center rounded-full border-[2.5px] p-0.5 ${key === color ? 'border-label' : 'border-transparent'}`}>
            <span className="grid size-full place-items-center rounded-full text-secondary-label" style={{ background: key ? COLLECTION_COLORS[key] : 'var(--color-fill)' }}>
              {!key && <Mark name="slash" className="size-4" />}
            </span>
          </button>)}
        </div>
      </section>
      <section>
        <h3 className="mb-2 px-1 text-subhead font-medium text-secondary-label">Icon</h3>
        <div role="radiogroup" aria-label="Icon" className="glass grid grid-cols-6 gap-2.5 rounded-card p-4">
          {(Object.keys(COLLECTION_MARKS) as MarkName[]).map((key) => {
            const on = key === icon
            return <button key={key} type="button" role="radio" aria-checked={on} aria-label={key} onClick={() => setIcon(key)}
              className="mx-auto grid size-11 cursor-pointer place-items-center rounded-full transition-colors"
              style={on ? { background: COLLECTION_COLORS[color ?? ''] ?? 'var(--color-label)', color: color ? '#fff' : 'var(--color-paper)' } : { background: 'var(--color-fill)' }}>
              <Mark name={key} className="size-6" />
            </button>
          })}
        </div>
      </section>
    </form>
  </Sheet>
}

/**
 * The bookmark on a word: a menu of Default and each collection, ticked while the word is in it, and a new one.
 * Ticking one saves the word; unticking the last unsaves it. The menu sits in <body>, so cards that clip can't cut it.
 */
export function SaveMenu({ wordId, hanzi, size = 'md', glass = false, className = '' }: { wordId: string; hanzi: string; size?: 'sm' | 'md'; /** On a sheet's bar, as iOS SaveButton. */ glass?: boolean; className?: string }) {
  const row = useSavedRow(wordId), lists = useLists() ?? []
  const mine = inLists(row), saved = mine.length > 0
  const [open, setOpen] = useState(false), [naming, setNaming] = useState(false)
  const [at, setAt] = useState<{ top: number; left: number; from: string } | null>(null)
  const button = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!open || !button.current) return
    const r = button.current.getBoundingClientRect(), width = 240
    const left = Math.max(8, Math.min(r.left, innerWidth - width - 8))
    setAt({ top: r.bottom + 8, left, from: `${r.left + r.width / 2 - left}px 0` })
  }, [open])
  useEffect(() => {
    if (!open) return
    // It is placed on the screen, not on the button: gone once the page under it moves.
    const close = (e: Event) => { if (!menu.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('scroll', close, true)
    return () => removeEventListener('scroll', close, true)
  }, [open])
  useDismiss(open, () => setOpen(false), button, menu)
  const toggle = (id: string) => void saveTo(wordId, mine.includes(id) ? mine.filter((l) => l !== id) : [...mine, id])
  const item = 'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-body hover:bg-fill'
  const dims = size === 'sm' ? 'size-9' : 'size-11'
  return <>
    <button ref={button} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={saved ? `${hanzi} is saved: choose collections` : `Save ${hanzi}`}
      title={saved ? 'Saved' : 'Save'} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o) }}
      className={`${dims} grid shrink-0 cursor-pointer place-items-center rounded-full transition-[colors,transform] active:scale-[0.92] ${glass ? 'relative liquid-glass liquid-glass-clear' : saved ? 'bg-tint-soft text-tint-text' : 'bg-fill text-label hover:bg-separator'} ${className}`}>
      {glass ? <AppIcon name={saved ? 'bookmark' : 'save'} className="size-[1.625rem]" /> : <Mark name="bookmark" className="size-[1.125rem]" />}
    </button>
    {createPortal(<PopMenu open={open && !!at} from={at?.from} ref={menu} aria-label="Save to" onClick={(e) => e.stopPropagation()}
      className="glass-thick fixed z-[60] w-60 rounded-2xl shadow-xl" style={{ top: at?.top, left: at?.left }}>
      {[{ id: DEFAULT_LIST, name: 'Default' }, ...lists].map((l) => {
        const on = mine.includes(l.id)
        return <button key={l.id} type="button" role="menuitemcheckbox" aria-checked={on} onClick={() => toggle(l.id)} className={item}>
          <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full ${on ? 'bg-tint text-white' : 'border-2 border-tertiary-label'}`}>{on && <Mark name="tick" className="size-3" />}</span>
          <span className="min-w-0 flex-1 truncate">{l.name}</span>
        </button>
      })}
      <div className="my-1 h-px bg-separator" />
      <button type="button" role="menuitem" onClick={() => { setOpen(false); setNaming(true) }} className={item}>
        <Mark name="plus" className="size-5 shrink-0" /><span>New Collection…</span>
      </button>
    </PopMenu>, document.body)}
    {/* The word is saved to the new collection. React passes clicks in a portal up to the card around the button,
        which would open the card: they stop here. */}
    <span className="contents" onClick={(e) => e.stopPropagation()}>
      <CollectionEditor open={naming} title="New Collection" onClose={() => setNaming(false)}
        onDone={async (name, icon, color) => { const id = await addList(name, icon, color); await saveTo(wordId, [...mine, id]) }} />
    </span>
  </>
}
