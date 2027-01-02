import { useCallback, useState } from 'react'
import { AppIcon, type IconName } from '@/components/ui/AppIcon'
import { Button } from '@/components/ui/Button'
import { Mark } from '@/components/ui/GlyphIcons'
import { ListRow } from '@/components/ui/ListGroup'
import { Sheet } from '@/components/ui/Sheet'
import { IconBadge } from './IconBadge'

/** A slider of a few stops, a label under each (iOS Stops). The browser's own slider lies unseen over the drawn one, for touch, mouse, keys and screen readers. `small`: for a menu. */
export function Stops({ title, at, labels, text, onChange, small = false, className = '' }: { title: string; at: number; labels: (string | null)[]; text: string; onChange: (i: number) => void; small?: boolean; className?: string }) {
  const last = labels.length - 1
  const x = (i: number) => small ? `calc(1rem + (100% - 2rem) * ${i / last})` : `calc(1.375rem + (100% - 2.75rem) * ${i / last})`
  const track = small ? 'top-3.5 h-3' : 'top-3 h-6'
  return <div data-sheet-nodrag className={`relative w-full max-w-xl ${small ? 'h-14' : 'h-[5.125rem]'} ${className}`}>
    <input type="range" min={0} max={last} step={1} value={at} onChange={(e) => onChange(Number(e.target.value))} aria-label={title} aria-valuetext={text}
      className={`peer absolute inset-x-0 top-0 z-10 m-0 w-full cursor-pointer appearance-none opacity-0 [&::-webkit-slider-thumb]:appearance-none ${small ? 'h-10 [&::-moz-range-thumb]:size-8 [&::-webkit-slider-thumb]:size-8' : 'h-12 [&::-moz-range-thumb]:size-11 [&::-webkit-slider-thumb]:size-11'}`} />
    <span aria-hidden="true" className={`absolute inset-x-2.5 rounded-full bg-fill ${track}`} />
    <span aria-hidden="true" className={`absolute left-2.5 rounded-full bg-tint transition-[width] duration-200 after:absolute after:rounded-full after:bg-white/35 ${track} ${small ? 'after:inset-x-1.5 after:top-0.5 after:h-[3px]' : 'after:inset-x-3 after:top-1 after:h-[5px]'}`} style={{ width: x(at) }} />
    {labels.map((label, i) => <span key={i} aria-hidden="true">
      <span className={`absolute -translate-x-1/2 rounded-full ${small ? 'top-[1.125rem] size-1' : 'top-5 size-2'} ${i <= at ? 'bg-white/90' : 'bg-tertiary-label/60'}`} style={{ left: x(i) }} />
      {label && <span className={`absolute -translate-x-1/2 whitespace-nowrap ${small ? 'top-[2.375rem] text-caption' : 'top-14 text-footnote'} ${i === at ? 'font-black text-label' : 'font-bold text-tertiary-label'}`} style={{ left: x(i) }}>{label}</span>}
    </span>)}
    <span aria-hidden="true" className={`absolute grid -translate-x-1/2 place-items-center rounded-full bg-tint transition-[left] duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-tint ${small ? 'top-[0.4375rem] size-[1.625rem] shadow-[0_2px_0_#1899d6] peer-focus-visible:outline-offset-2' : 'top-0 size-11 shadow-[0_4px_0_#1899d6] peer-focus-visible:outline-offset-4'}`} style={{ left: x(at) }}>
      <span className={`rounded-full bg-white ${small ? 'size-2.5' : 'size-[1.125rem]'}`} />
    </span>
  </div>
}

/**
 * A numeric setting as on iOS (its dialRow and ValueSheet): a row showing the value, opening a sheet where it is picked from a
 * few fixed stops on a slider; changes apply as it moves. `label`: what stands under a stop; `stepper`: − and + beside the value.
 */
export function ValueRow({ title, icon, value, values, text, label = text, note, stepper = false, onChange }: {
  title: string; icon: IconName; value: number; values: number[]; text: (v: number) => string; label?: (v: number) => string | null
  note?: string; stepper?: boolean; onChange: (v: number) => void
}) {
  const [open, setOpen] = useState(false), close = useCallback(() => setOpen(false), [])
  // The nearest stop: a value from another device or an older version may lie between two.
  const at = values.reduce((a, v, i) => (Math.abs(v - value) < Math.abs(values[a] - value) ? i : a), 0)
  const step = (by: number, name: string) => <button type="button" aria-label={name} disabled={!values[at + by]} onClick={() => onChange(values[at + by])}
    className="glass grid size-12 cursor-pointer place-items-center rounded-2xl! text-tint-text disabled:cursor-default disabled:opacity-40"><Mark name={by < 0 ? 'minus' : 'plus'} className="size-5" /></button>
  return <>
    <ListRow leading={<IconBadge icon={icon} />} title={<span className="font-semibold">{title}</span>} onClick={() => setOpen(true)}
      trailing={<span className="text-body font-semibold tabular-nums text-secondary-label">{text(value)}</span>} />
    <Sheet open={open} onClose={close} label={title}>
      <div className="flex flex-col items-center text-center">
        <AppIcon name={icon} className="mt-3 size-16" />
        <p className="mt-2 text-subhead font-bold text-secondary-label">{title}</p>
        <div className="flex items-center gap-5">
          {stepper && step(-1, 'Fewer')}
          <p className="min-w-24 font-display text-[3.75rem] leading-[1.364] font-extrabold tabular-nums">{text(value)}</p>
          {stepper && step(1, 'More')}
        </div>
        {note && <p className="max-w-80 text-footnote font-semibold text-balance text-tertiary-label">{note}</p>}
        <Stops title={title} at={at} labels={values.map(label)} text={text(values[at])} onChange={(i) => onChange(values[i])} className="mt-7" />
        <Button size="lg" onClick={close} className="mt-3 min-h-[3.25rem] w-full">Done</Button>
      </div>
    </Sheet>
  </>
}
