import { forwardRef, useRef, type InputHTMLAttributes, type RefObject } from 'react'
import { AppIcon } from './AppIcon'
import { Mark } from './GlyphIcons'

/** A box to type in: its edge turns blue while it has the cursor (iOS fieldBox). `small`: inside a row. */
export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { small?: boolean }>(function TextField({ small = false, className = '', ...props }, ref) {
  return <input ref={ref} {...props} className={`min-w-0 border-[2.5px] border-(--card-edge) bg-(--card-fill) font-semibold placeholder:text-tertiary-label focus:border-tint ${small ? 'min-h-10 rounded-xl px-3' : 'min-h-12 rounded-2xl px-4'} ${className}`} />
})

/** The search field (iOS SearchField), with a cross to clear it. `magnifier` is off on the Search tab, whose bar already shows one. */
export function SearchField({ value, onChange, label, field, magnifier = true, className = '', ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string; onChange: (text: string) => void; label: string; field?: RefObject<HTMLInputElement>; magnifier?: boolean
}) {
  const own = useRef<HTMLInputElement>(null), input = field ?? own
  return <label className={`flex h-[52px] min-w-0 items-center gap-2.5 rounded-[18px] border-[2.5px] border-(--card-edge) bg-(--card-fill) px-[13.5px] focus-within:border-tint ${className}`}>
    {magnifier && <AppIcon name="search" className="size-6" />}<span className="sr-only">{label}</span>
    <input ref={input} type="search" value={value} onChange={(e) => onChange(e.target.value)} enterKeyHint="search" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} {...props}
      className="min-w-0 flex-1 bg-transparent text-[17px] font-medium text-label placeholder:text-tertiary-label [&::-webkit-search-cancel-button]:hidden" />
    {value && <button type="button" aria-label="Clear" onClick={() => { onChange(''); input.current?.focus() }}
      className="grid size-[22px] shrink-0 cursor-pointer place-items-center rounded-full bg-tertiary-label text-(--card-fill)"><Mark name="cross" className="size-3.5" /></button>}
  </label>
}
