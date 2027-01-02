import { useEffect, useState } from 'react'
import { Mark } from '@/components/ui/GlyphIcons'
import { Baobao } from '@/components/mascot/Baobao'
import { Button } from '@/components/ui/Button'
import { askFirst, Dialog } from '@/components/ui/Confirm'
import { TextField } from '@/components/ui/Field'
import { ListRow } from '@/components/ui/ListGroup'
import { ProgressBar } from '@/components/ui/Progress'
import { Segmented } from '@/components/ui/Segmented'
import { Stagger } from '@/components/ui/motion'
import {
  freeLimit, getKey, getLastError, getLimit, getModels, isChecking, lastMinute, loadModels, ready, resetTime, setKey, setLimit, stale, suits, tokenLimit, usage, useGemini, type Model, type Usage,
} from '@/lib/gemini'
import { IconBadge } from './IconBadge'
import { SettingsSection } from './SettingsSection'

const Name = ({ children, danger }: { children: string; danger?: boolean }) => <span className={`font-semibold ${danger ? 'text-danger-text' : ''}`}>{children}</span>
const Away = () => <Mark name="chevron" className="size-4 text-tertiary-label" />
const None = () => <p className="px-4 py-3 text-body text-secondary-label">No requests yet.</p>

const SHORT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 2 })
/** AI Studio's short names, explained when tapped. */
const TERMS = {
  RPM: 'Requests per minute: used in the last minute / the most allowed.',
  TPM: 'Tokens per minute: input tokens (the text sent to the model) in the last minute / the most allowed.',
  RPD: 'Requests per day: used today / the most allowed.',
}

/** Each model's use against its free limits, as AI Studio › Rate limit; a row opens its limits to edit. */
function ModelTable({ models, used, onEdit }: { models: Model[]; used: Record<string, Usage>; onEdit: (model: Model) => void }) {
  const [term, setTerm] = useState<keyof typeof TERMS | null>(null), terms = Object.keys(TERMS) as (keyof typeof TERMS)[]
  const row = 'grid w-full grid-cols-[minmax(0,1fr)_2.75rem_4.5rem_4.25rem] gap-2.5'
  return <div className="mx-4 divide-y divide-separator">
    <div>
      <div className={`${row} items-center text-footnote font-bold text-secondary-label`}><span>Model</span>
        {terms.map((t) => <button key={t} type="button" aria-expanded={term === t} aria-controls="limit-term" onClick={() => setTerm(term === t ? null : t)}
          className={`min-h-11 cursor-pointer text-left underline decoration-dotted underline-offset-4 ${term === t ? 'text-tint-text' : ''}`}>{t}</button>)}
      </div>
      <p id="limit-term" role="status" className={`text-footnote font-semibold text-secondary-label ${term ? 'pb-3' : ''}`}>{term && (term === 'RPD' ? `${TERMS.RPD} It starts again at ${resetTime()}.` : TERMS[term])}</p>
    </div>
    {models.map((m) => {
      const { id, name } = m
      const limit = getLimit(id), minute = lastMinute(id)
      const cells = [[minute.requests, limit?.perMinute], [minute.input, tokenLimit(id)], [used[id]?.requests ?? 0, limit?.perDay]] as const
      return <button key={id} type="button" onClick={() => onEdit(m)} className={`${row} min-h-[3.15rem] cursor-pointer items-center py-2.5 text-left transition-opacity active:opacity-60`}>
        <span className="text-subhead font-semibold">{name}</span>
        {cells.map(([n, max], i) => <span key={i} className="space-y-1.5">
          <span className={`block whitespace-nowrap text-footnote font-semibold tabular-nums ${max && n >= max ? 'text-danger-text' : 'text-secondary-label'}`}><span className="sr-only">{terms[i]} </span>{SHORT.format(n)} / {max ? SHORT.format(max) : '–'}</span>
          <span aria-hidden="true" className="block"><ProgressBar value={max ? n / max : 0} color={max && n >= max ? '#ff4b4b' : '#1cb0f6'} className="h-1.5" /></span>
        </span>)}
      </button>
    })}
  </div>
}

/** A model's limits, as typed. Equal to the free tier's, they aren't kept, so they follow it. */
function LimitForm({ id, onDone }: { id: string; onDone: () => void }) {
  const now = getLimit(id), free = freeLimit(id)
  const [minute, setMinute] = useState(String(now?.perMinute ?? '')), [day, setDay] = useState(String(now?.perDay ?? ''))
  const typed = { perMinute: Math.floor(Number(minute)), perDay: Math.floor(Number(day)) }, valid = typed.perMinute > 0 && typed.perDay > 0
  const isFree = !!free && typed.perMinute === free.perMinute && typed.perDay === free.perDay
  const field = (name: string, hint: string, value: string, set: (v: string) => void) => <label className="flex min-h-14 items-center gap-3 px-4">
    <span className="flex-1"><span className="block text-body font-bold">{name}</span><span className="block text-footnote font-semibold text-secondary-label">{hint}</span></span>
    <TextField small inputMode="numeric" value={value} onChange={(e) => set(e.target.value.replace(/\D/g, ''))} onFocus={(e) => e.target.select()} className="w-28 text-right text-body tabular-nums" />
  </label>
  return <form className="mt-4 text-left" onSubmit={(e) => { e.preventDefault(); if (valid) { setLimit(id, isFree ? undefined : typed); onDone() } }}>
    <div className="divide-y divide-separator rounded-2xl bg-(--group-fill) py-1">
      {field('RPM', 'Requests per minute', minute, setMinute)}
      {field('RPD', 'Requests per day', day, setDay)}
    </div>
    <div className="flex min-h-11 items-center justify-between gap-3 px-4 text-footnote font-semibold text-secondary-label">
      {free && <><span>Free tier: {free.perMinute} RPM, {free.perDay.toLocaleString('en')} RPD</span>
        {!isFree && <button type="button" onClick={() => { setMinute(String(free.perMinute)); setDay(String(free.perDay)) }} className="min-h-11 cursor-pointer font-bold text-tint-text">Reset</button>}</>}
    </div>
    <div className="mt-2 grid grid-cols-2 gap-3">
      <Button type="button" variant="secondary" size="lg" onClick={onDone}>Cancel</Button>
      <Button type="submit" size="lg" disabled={!valid}>Save</Button>
    </div>
  </form>
}

const RANGES = [{ value: '1', label: 'Today' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }] as const

/** What each model was used for: requests, then tokens in and out. */
function UsageRows({ used }: { used: [string, Usage][] }) {
  return used.length ? <div className="mx-4 divide-y divide-separator">{used.map(([model, u]) => <div key={model} className="py-3">
    <p className="flex justify-between gap-3 text-body font-semibold"><span className="min-w-0 truncate">{model}</span><span className="shrink-0 tabular-nums text-secondary-label">{u.requests} request{u.requests === 1 ? '' : 's'}</span></p>
    <p className="text-footnote font-semibold tabular-nums text-secondary-label">{[`${u.input.toLocaleString()} in`, `${u.output.toLocaleString()} out`, u.thoughts && `${u.thoughts.toLocaleString()} thinking`, u.errors && `${u.errors} failed`].filter(Boolean).join(' · ')}</p>
  </div>)}</div> : <None />
}

/** The Gemini key, the models with their free limits and what has been used, as iOS AISettingsView. `brief`: only the key and models, where one is being added. */
export function AISetup({ brief = false, onDone }: { brief?: boolean; onDone?: () => void }) {
  useGemini()
  const key = getKey(), models = getModels(), error = getLastError()
  const [adding, setAdding] = useState(false), [limiting, setLimiting] = useState(false), [edited, setEdited] = useState<Model | null>(null), [range, setRange] = useState<(typeof RANGES)[number]['value']>('1')
  const [typed, setTyped] = useState('')
  useEffect(() => { if (key && (!getModels().length || stale())) void loadModels() }, [key])
  // Only models that answered, and only those offered here.
  const of = (days: number) => Object.entries(usage(days)).filter(([id, u]) => u.requests > 0 && suits(id)).sort(([a], [b]) => (a < b ? -1 : 1))
  const used = usage(1)
  const remove = async () => {
    if (await askFirst({ title: 'Remove the Gemini key?', text: 'Baobao can’t answer until you add a key again. Your chats and saved answers stay.', yes: 'Remove', danger: true })) setKey('')
  }

  return <Stagger className="-mt-5">
    <SettingsSection footer="Answers in Chat and explains words and grammar. The key stays in this browser and is sent only to Google; it isn’t synced or backed up.">
      {key ? <ListRow leading={<IconBadge icon="key" />} title={<Name>Key</Name>} trailing={<span className="font-mono text-body text-secondary-label">…{key.slice(-4)}</span>} />
        : <ListRow leading={<IconBadge icon="plus" />} title={<Name>Add Key</Name>} onClick={() => { setTyped(''); setAdding(true) }} />}
      {key && <ListRow leading={<IconBadge icon="trash" />} title={<Name danger>Remove Key</Name>} onClick={() => void remove()} />}
      <ListRow href="https://aistudio.google.com/apikey" leading={<IconBadge icon="forward" />} title={<Name>Get a Free Key</Name>} trailing={<Away />} />
    </SettingsSection>

    {key && <SettingsSection title="Models" aria-busy={isChecking()} footer={error ? <span role="alert" className="font-semibold break-words text-danger-text">{error}</span>
      : `Only models that answered a test request from this key are listed: one request each, once a week. Lighter models (Flash-Lite) usually allow the most free requests a day. The limits are the free tier’s: tap a model to change them.`}>
      {isChecking() ? <div role="status" className="flex min-h-13 items-center gap-3 px-4 py-2.5"><Baobao mood="thinking" className="size-8 animate-pulse" /><span className="text-body font-semibold text-secondary-label">Testing each model…</span></div>
        : models.length ? <ModelTable models={models} used={used} onEdit={(m) => { setEdited(m); setLimiting(true) }} />
        : <ListRow leading={<IconBadge icon="sync" />} title={<Name>Load Models</Name>} onClick={() => void loadModels()} />}
    </SettingsSection>}

    {!brief && <SettingsSection title="Usage" footer={`Counted in this browser from Gemini’s own token counts, and kept for 31 days. A day is Google’s, which resets at ${resetTime()}.`}>
      <div>
        <div className="px-4 pt-3 pb-1"><Segmented label="Time range" fill options={RANGES} value={range} onChange={setRange} /></div>
        <UsageRows used={of(Number(range))} />
      </div>
      <ListRow href="https://aistudio.google.com/rate-limit" leading={<IconBadge icon="chart" />} title={<Name>Limits in AI Studio</Name>} trailing={<Away />} />
    </SettingsSection>}
    {onDone && ready() && <Button size="lg" className="mt-7 w-full" onClick={onDone}>Done</Button>}

    <Dialog open={adding} onClose={() => setAdding(false)} title="Gemini API Key" text="From Google AI Studio › Get API key." pose="key">
      <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { setKey(typed); setAdding(false) } }}>
        <TextField type="password" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="AIza…" aria-label="Gemini API key" className="w-full text-body" />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={() => setAdding(false)}>Cancel</Button>
          <Button type="submit" size="lg" disabled={!typed.trim()}>Save</Button>
        </div>
      </form>
    </Dialog>
    <Dialog open={limiting} onClose={() => setLimiting(false)} title={edited?.name ?? ''} text="Match AI Studio › Rate limit. This only changes what Baobao shows, not how much Google allows." pose="key">
      {edited && <LimitForm id={edited.id} onDone={() => setLimiting(false)} />}
    </Dialog>
  </Stagger>
}
