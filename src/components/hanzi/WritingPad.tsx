import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { AppIcon } from '@/components/ui/AppIcon'
import { strokesOf } from './ColoredHanzi'

/** The square to write a character in by finger, pen or mouse, over its faint outline when `trace` (iOS WritingPad). */
export function WritingPad({ char, trace, onTrace }: { char: string; trace: boolean; onTrace: (on: boolean) => void }) {
  const [paths, setPaths] = useState<string[]>([])
  const [outline, setOutline] = useState<string[]>([])
  const active = useRef<number | null>(null)
  useEffect(() => { let live = true; void strokesOf(char).then((s) => { if (live) setOutline(s ?? []) }); return () => { live = false } }, [char])
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return `${((e.clientX - r.left) * 1024 / r.width).toFixed()} ${((e.clientY - r.top) * 1024 / r.height).toFixed()}`
  }
  // A palm or second finger doesn't join the line being drawn.
  const end = (e: PointerEvent<SVGSVGElement>) => { if (active.current === e.pointerId) active.current = null }
  const corner = 'absolute top-1.5 grid size-9 cursor-pointer place-items-center rounded-full bg-paper transition-transform active:scale-90'
  return <div className="relative aspect-square w-full overflow-hidden rounded-[22px] bg-fill">
    {/* Each touch is the pen's: it must not drag the sheet. */}
    <svg viewBox="0 0 1024 1024" data-sheet-nodrag="" className="size-full touch-none" role="img" aria-label={`Writing area for ${char}`}
      onPointerDown={(e) => { if (active.current !== null) return; active.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); const p = point(e); setPaths((all) => [...all, `M${p}L${p}`]) }}
      onPointerMove={(e) => { if (active.current !== e.pointerId) return; const p = point(e); setPaths((all) => [...all.slice(0, -1), `${all.at(-1)}L${p}`]) }}
      onPointerUp={end} onPointerCancel={end}>
      <path d="M512 0V1024M0 512H1024M0 0L1024 1024M1024 0L0 1024" stroke="var(--card-edge)" strokeWidth="5" strokeDasharray="20 20" />
      {trace && <g transform="translate(0, 900) scale(1, -1)" fill="var(--color-label)" opacity="0.12">{outline.map((d, i) => <path key={i} d={d} />)}</g>}
      {paths.map((d, i) => <path key={i} d={d} fill="none" stroke="var(--color-label)" strokeWidth="44" strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
    <button type="button" aria-pressed={trace} aria-label="Trace" title="Trace" onClick={() => onTrace(!trace)} className={`${corner} left-1.5`}><AppIcon name="trace" className={`size-[1.375rem] ${trace ? '' : 'opacity-55 grayscale'}`} /></button>
    {paths.length > 0 && <button type="button" aria-label="Clear writing" title="Clear" onClick={() => setPaths([])} className={`${corner} right-1.5`}><AppIcon name="trash" className="size-5" /></button>}
  </div>
}
