import type { ReactNode } from 'react'
import { AppIcon, type IconName } from '@/components/ui/AppIcon'
import { Rise } from '@/components/ui/motion'
import { Baobao } from '@/components/mascot/Baobao'
import { MASCOTS } from '@/components/mascot/mascots'
import { EVENTS, EventPicture } from '@/components/events/EventScene'
import { useSettings, type Theme } from '@/store/settings'

/** A tiny page in one look (iOS theme picker): sidebar, a card with a word, coloured rows. System shows both halves. */
function ThemePreview({ theme }: { theme: Theme }) {
  const page = (dark: boolean) => {
    const bg = dark ? '#131f24' : '#ffffff', card = dark ? '#1f2f36' : '#ffffff', edge = dark ? '#37464f' : '#e5e5e5', ink = dark ? '#f1f7fb' : '#3c3c3c'
    const row = (color: string) => <span className="flex h-3 items-center gap-1 rounded-[3px] border px-0.5" style={{ background: card, borderColor: edge }}>
      <span className="size-1.5 rounded-[2px]" style={{ background: color }} /><span className="h-0.5 flex-1 rounded" style={{ background: ink }} /></span>
    return <span className="flex size-full gap-1 p-1" style={{ background: bg }}>
      <span className="flex w-5 flex-col gap-1 rounded-[3px] border p-0.5" style={{ background: dark ? '#1a2a31' : '#fafafa', borderColor: edge }}>
        {['#ff9600', '#ff4b4b', '#58cc02', '#ce82ff', '#1cb0f6', '#ffc800', '#777'].map((c) => <span key={c} className="flex items-center gap-0.5"><span className="size-1 rounded-[1px]" style={{ background: c }} /><span className="h-px flex-1" style={{ background: ink }} /></span>)}
      </span>
      <span className="flex flex-1 flex-col gap-1">
        <span className="flex h-5 items-center gap-1 rounded-[3px] border px-1" style={{ background: card, borderColor: edge }}><span lang="zh-CN" className="font-han text-[8px]" style={{ color: ink }}>学</span><span className="h-0.5 flex-1 rounded bg-[#1cb0f6]" /></span>
        <span className="h-4 rounded-[3px] border" style={{ background: card, borderColor: edge }}><span className="m-1 ml-auto block h-1.5 w-4 rounded-sm bg-[#58cc02]" /></span>
        {row('#58cc02')}{row('#1cb0f6')}{row('#ff9600')}
      </span>
    </span>
  }
  return <span aria-hidden="true" className="relative block h-[8.75rem] w-[6.5rem] overflow-hidden rounded-xl border border-separator shadow-sm">
    {theme === 'dark' ? page(true) : page(false)}
    {theme === 'system' && <span className="absolute inset-y-0 right-0 w-1/2 overflow-hidden"><span className="absolute inset-y-0 right-0 w-[6.5rem]">{page(true)}</span></span>}
  </span>
}

/** A setting chosen by its picture, each with its name and a line on what it is (iOS PicturePicker). */
function PicturePicker<T extends string>({ title, icon, value, options, onChange, picture, footer }: {
  title: string; icon: IconName; value: T; options: { value: T; name: string; note: string }[]; onChange: (v: T) => void; picture: (v: T) => ReactNode; footer: string
}) {
  return <Rise className="mt-7">
    <section className="rounded-[1.625rem] bg-(--group-fill) p-4">
      <h2 className="flex items-center gap-3 text-body font-bold"><AppIcon name={icon} className="size-8" />{title}</h2>
      <div role="radiogroup" aria-label={title} className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
        {options.map((o) => {
          const on = o.value === value
          return <button key={o.value} type="button" role="radio" aria-checked={on} aria-label={`${title}: ${o.name}. ${o.note}`} onClick={() => onChange(o.value)}
            className="group flex cursor-pointer flex-col items-center gap-1.5 text-center">
            <span className={`grid h-28 w-full place-items-center overflow-hidden rounded-[1.125rem] bg-(--color-paper) transition ${on ? 'ring-[2.5px] ring-tint' : 'ring-1 ring-separator'}`}>
              <span className={`grid size-full place-items-center transition-transform duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)] ${on ? 'scale-100' : 'scale-[0.88] group-active:scale-[0.84]'}`}>{picture(o.value)}</span>
            </span>
            <span className={`text-subhead ${on ? 'font-black text-label' : 'font-bold text-secondary-label'}`}>{o.name}</span>
            <span className="text-caption font-semibold text-secondary-label">{o.note}</span>
          </button>
        })}
      </div>
    </section>
    <p className="px-4 pt-2 text-footnote text-secondary-label">{footer}</p>
  </Rise>
}

/** Settings › Appearance, as on iOS: the theme, the mascot, and the seasonal event. */
export function AppearanceSettings() {
  const s = useSettings()
  return <>
    <Rise className="mt-7">
      <section className="rounded-[1.625rem] bg-(--group-fill) p-4">
        <h2 className="mb-3 flex items-center gap-3 text-body font-bold"><AppIcon name="theme" className="size-8" />Theme</h2>
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-3">
          {(['system', 'light', 'dark'] as Theme[]).map((t) => {
            const on = s.theme === t
            return <button key={t} type="button" role="radio" aria-checked={on} onClick={() => s.set({ theme: t })} className="flex cursor-pointer flex-col items-center gap-2">
              <span className={`rounded-[0.875rem] p-0.5 ${on ? 'ring-[2.5px] ring-tint' : ''}`}><ThemePreview theme={t} /></span>
              <span aria-hidden="true" className={`grid size-5 place-items-center rounded-full border-2 ${on ? 'border-tint' : 'border-tertiary-label'}`}>{on && <span className="size-2.5 rounded-full bg-tint" />}</span>
              <span className="text-subhead font-semibold capitalize">{t}</span>
            </button>
          })}
        </div>
      </section>
    </Rise>
    <PicturePicker title="Mascot" icon="mascot" value={s.mascot} onChange={(mascot) => s.set({ mascot })}
      options={MASCOTS.map((m) => ({ value: m.id, name: m.name, note: `${m.han} · ${m.note}` }))}
      picture={(m) => <Baobao only={m} className="size-21" />}
      footer="Who keeps you company on every page." />
    <PicturePicker title="Event" icon="calendar" value={s.event} onChange={(event) => s.set({ event })}
      options={EVENTS.map((e) => ({ value: e.id, name: e.name, note: e.note }))}
      picture={(e) => e === 'none' ? <Baobao mood="happy" pose={{ armR: 1.9 }} className="size-21" /> : <EventPicture event={e} />}
      footer="An event puts a scene to tap on Home and something falling over the whole app." />
  </>
}
