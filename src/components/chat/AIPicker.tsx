import { useRef, useState } from 'react'
import { Stops } from '@/components/settings/ValueRow'
import { Mark } from '@/components/ui/GlyphIcons'
import { FloatingMenu } from '@/components/ui/PopMenu'
import { getLevel, getModel, getModels, levelsOf, setLevel, setModel, useGemini } from '@/lib/gemini'

const PILL = 'flex min-h-9 min-w-0 cursor-pointer items-center gap-1.5 rounded-full bg-fill px-3.5 text-footnote font-bold text-secondary-label transition-transform active:scale-95'
const NAMES: Record<string, string> = { '': 'Auto', minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High' }

/**
 * The model that answers and how much it thinks first, picked together where AI is asked: one choice for the whole app
 * (iOS AIChoice). The panel stays open as they change.
 */
export function AIPicker() {
  useGemini()
  const model = getModel(), models = getModels(), name = models.find((m) => m.id === model)?.name ?? model
  // Google's own default first, then from least to most.
  const levels = ['', ...levelsOf(model)], level = NAMES[getLevel(model)]
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  if (!model || !models.length) return null
  return <>
    <button ref={button} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={`Model: ${name}${levels.length > 1 ? `, thinking: ${level}` : ''}`} onClick={() => setOpen(!open)} className={PILL}>
      <span className="truncate">{name}</span>{levels.length > 1 && <span className="shrink-0">· {level}</span>}<Mark name="chevronDown" className="size-3 shrink-0" />
    </button>
    <FloatingMenu open={open} close={() => setOpen(false)} button={button} width={320} focus="[aria-checked=true]" role="group" aria-label="Model and thinking" className="flex flex-col">
      <div role="radiogroup" aria-label="Model" className="-m-1 min-h-0 overflow-y-auto p-1 [scrollbar-width:thin]" onKeyDown={(e) => {
        const next = e.key === 'ArrowDown' ? document.activeElement?.nextElementSibling : e.key === 'ArrowUp' ? document.activeElement?.previousElementSibling : null
        if (next) { e.preventDefault(); (next as HTMLElement).focus() }
      }}>
        {models.map((m) => <button key={m.id} type="button" role="radio" aria-checked={m.id === model} onClick={() => setModel(m.id)}
          className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-body font-semibold hover:bg-fill">
          <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full ${m.id === model ? 'bg-tint text-white' : 'border-2 border-tertiary-label'}`}>{m.id === model && <Mark name="tick" className="size-3" />}</span>
          <span className="min-w-0 flex-1 truncate">{m.name}</span>
        </button>)}
      </div>
      {/* As tall without a slider, so the models don't move under the finger. */}
      <div className="mt-2 h-24 shrink-0 border-t border-separator px-1.5 pt-2.5">
        <p className="mb-1 px-1.5 text-footnote font-bold text-secondary-label">Thinking</p>
        {levels.length > 1 ? <Stops small title="Thinking" at={levels.indexOf(getLevel(model))} labels={levels.map((l) => NAMES[l])} text={level} onChange={(i) => setLevel(model, levels[i])} />
          : <p className="px-1.5 text-subhead font-semibold text-tertiary-label">This model has no thinking levels.</p>}
      </div>
    </FloatingMenu>
  </>
}
