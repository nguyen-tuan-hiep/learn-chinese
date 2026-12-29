import { useEffect, useState } from 'react'
import { ChevronsUpDown } from 'lucide-react'
import { Baobao } from '@/components/mascot/Baobao'
import { Button } from '@/components/ui/Button'
import { askFirst, Dialog } from '@/components/ui/Confirm'
import { ListRow } from '@/components/ui/ListGroup'
import { Stagger } from '@/components/ui/motion'
import { ProgressBar } from '@/components/ui/Progress'
import {
  getKey, getLastError, getLimit, getModel, getModels, isChecking, lastMinute, loadModels, ready, resetTime, setKey, setLimit, setModel, stale, suits, usage, useGemini, type Usage,
} from '@/lib/gemini'
import { IconBadge } from './IconBadge'
import { SettingsSection } from './SettingsSection'

const FIELD = 'min-h-12 w-full min-w-0 rounded-2xl border-2 border-(--card-edge) bg-(--card-fill) px-4 text-body font-semibold'
const Name = ({ children, danger }: { children: string; danger?: boolean }) => <span className={`font-semibold ${danger ? 'text-danger-text' : ''}`}>{children}</span>
const Away = () => <span aria-hidden="true" className="text-tertiary-label">›</span>
const None = () => <p className="px-4 py-3 text-body text-secondary-label">No requests yet.</p>

/** Used against the limit, with a bar that turns red when it's reached. */
function Meter({ label, used, limit }: { label: string; used: number; limit?: number }) {
  return <div className="space-y-2 px-4 py-3">
    <p className="flex justify-between gap-3 text-body font-semibold"><span>{label}</span><span className="tabular-nums text-secondary-label">{limit ? `${used} / ${limit.toLocaleString()}` : used}</span></p>
    {limit && <ProgressBar value={used / limit} color={used >= limit ? '#ff4b4b' : '#1cb0f6'} className="h-2.5" />}
  </div>
}

/** What each model was used for: requests, then tokens in and out. */
function UsageRows({ used }: { used: [string, Usage][] }) {
  return used.length ? used.map(([model, u]) => <div key={model} className="px-4 py-3">
    <p className="flex justify-between gap-3 text-body font-semibold"><span className="min-w-0 truncate">{model}</span><span className="shrink-0 tabular-nums text-secondary-label">{u.requests} request{u.requests === 1 ? '' : 's'}</span></p>
    <p className="text-footnote font-semibold tabular-nums text-secondary-label">{[`${u.input.toLocaleString()} in`, `${u.output.toLocaleString()} out`, u.thoughts && `${u.thoughts.toLocaleString()} thinking`, u.errors && `${u.errors} failed`].filter(Boolean).join(' · ')}</p>
  </div>) : <None />
}

/** The Gemini key, the model, its free limit and what has been used, as iOS AISettingsView. `brief`: only the key and model, where one is being added. */
export function AISetup({ brief = false, onDone }: { brief?: boolean; onDone?: () => void }) {
  useGemini()
  const key = getKey(), model = getModel(), models = getModels(), limit = getLimit(model), error = getLastError()
  const [adding, setAdding] = useState(false), [limiting, setLimiting] = useState(false)
  const [typed, setTyped] = useState(''), [perDay, setPerDay] = useState(''), [perMinute, setPerMinute] = useState('')
  useEffect(() => { if (key && (!getModels().length || stale())) void loadModels() }, [key])
  // Only models that answered, and only those offered here.
  const of = (days: number) => Object.entries(usage(days)).filter(([id, u]) => u.requests > 0 && suits(id)).sort(([a], [b]) => (a < b ? -1 : 1))
  const today = of(1), usedToday = usage(1)[model]?.requests ?? 0
  const remove = async () => {
    if (await askFirst({ title: 'Remove the Gemini key?', text: 'Baobao can’t answer until you add a key again. Your chats and saved answers stay.', yes: 'Remove', danger: true })) setKey('')
  }
  const day = Math.floor(Number(perDay)), minute = Math.floor(Number(perMinute)), valid = day > 0 && minute > 0

  return <Stagger className="-mt-7">
    <SettingsSection footer="Answers in Chat and explains words and grammar. The key stays in this browser and is sent only to Google; it isn’t synced or backed up.">
      {key ? <ListRow leading={<IconBadge icon="key" />} title={<Name>Key</Name>} trailing={<span className="font-mono text-body text-secondary-label">…{key.slice(-4)}</span>} />
        : <ListRow leading={<IconBadge icon="plus" />} title={<Name>Add Key</Name>} onClick={() => { setTyped(''); setAdding(true) }} />}
      {key && <ListRow leading={<IconBadge icon="trash" />} title={<Name danger>Remove Key</Name>} onClick={() => void remove()} />}
      <ListRow href="https://aistudio.google.com/apikey" leading={<IconBadge icon="forward" />} title={<Name>Get a Free Key</Name>} trailing={<Away />} />
    </SettingsSection>

    {key && <SettingsSection title="Model" aria-busy={isChecking()} footer={error ? <span role="alert" className="font-semibold break-words text-danger-text">{error}</span>
      : `Only models that answered a test request from this key are listed: one request each, once a week. Lighter models (Flash-Lite) usually allow the most free requests a day.${model ? ` Now: ${model}.` : ''}`}>
      {isChecking() ? <div role="status" className="flex min-h-13 items-center gap-3 px-4 py-2.5"><Baobao mood="thinking" className="size-8 animate-pulse" /><span className="text-body font-semibold text-secondary-label">Testing each model…</span></div>
        : models.length ? <label className="relative flex min-h-13 cursor-pointer items-center gap-3 px-4 py-2.5">
          <IconBadge icon="sliders" /><span className="flex-1 text-body font-semibold">Model</span>
          <select value={model} onChange={(e) => setModel(e.target.value)} className="max-w-[65%] cursor-pointer appearance-none truncate bg-transparent pr-6 text-right text-body font-semibold text-secondary-label">
            {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <ChevronsUpDown aria-hidden="true" className="pointer-events-none absolute right-4 size-4 text-secondary-label" strokeWidth={2.6} />
        </label>
        : <ListRow leading={<IconBadge icon="sync" />} title={<Name>Load Models</Name>} onClick={() => void loadModels()} />}
    </SettingsSection>}

    {!brief && key && model && <SettingsSection title={`Free limit · ${model}`} footer={limit
      ? `${Math.max(0, limit.perDay - usedToday).toLocaleString()} requests left today; the count starts again at ${resetTime()}. Google doesn’t tell apps the limits, so they’re set here: check them in AI Studio.`
      : 'Google doesn’t tell apps the limits. Copy this model’s from AI Studio › Rate limit.'}>
      <Meter label="Today" used={usedToday} limit={limit?.perDay} />
      <Meter label="Last minute" used={lastMinute()} limit={limit?.perMinute} />
      <ListRow leading={<IconBadge icon="sliders" />} title={<Name>{limit ? 'Edit Limits' : 'Set Limits'}</Name>}
        onClick={() => { setPerDay(limit ? String(limit.perDay) : ''); setPerMinute(limit ? String(limit.perMinute) : ''); setLimiting(true) }} />
    </SettingsSection>}

    {!brief && <SettingsSection title="Today" footer={`Google’s day, which resets at ${resetTime()}. Free limits are per model and per day; AI Studio shows yours.`}>
      <UsageRows used={today} />
    </SettingsSection>}
    {!brief && <SettingsSection title="Last 30 days" footer="Counted in this browser from Gemini’s own token counts, and kept for 31 days.">
      <UsageRows used={of(30)} />
      <ListRow href="https://aistudio.google.com/rate-limit" leading={<IconBadge icon="chart" />} title={<Name>Limits in AI Studio</Name>} trailing={<Away />} />
    </SettingsSection>}
    {onDone && ready() && <Button size="lg" className="mt-7 w-full" onClick={onDone}>Done</Button>}

    <Dialog open={adding} onClose={() => setAdding(false)} title="Gemini API Key" text="From Google AI Studio › Get API key." pose="key">
      <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { setKey(typed); setAdding(false) } }}>
        <input type="password" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="AIza…" aria-label="Gemini API key" className={FIELD} />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={() => setAdding(false)}>Cancel</Button>
          <Button type="submit" size="lg" disabled={!typed.trim()}>Save</Button>
        </div>
      </form>
    </Dialog>
    <Dialog open={limiting} onClose={() => setLimiting(false)} title="Free Limit" text={`As AI Studio › Rate limit shows them for ${model}: RPD and RPM.`} pose="key">
      <form className="mt-4 text-left" onSubmit={(e) => { e.preventDefault(); if (valid) { setLimit(model, { perDay: day, perMinute: minute }); setLimiting(false) } }}>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-subhead font-semibold">Requests a day<input inputMode="numeric" value={perDay} onChange={(e) => setPerDay(e.target.value)} className={`mt-1.5 ${FIELD}`} /></label>
          <label className="text-subhead font-semibold">Requests a minute<input inputMode="numeric" value={perMinute} onChange={(e) => setPerMinute(e.target.value)} className={`mt-1.5 ${FIELD}`} /></label>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={() => setLimiting(false)}>Cancel</Button>
          <Button type="submit" size="lg" disabled={!valid}>Save</Button>
        </div>
        <Button type="button" variant="ghost" className="mt-2 w-full" onClick={() => { setLimit(model); setLimiting(false) }}>Use Default</Button>
      </form>
    </Dialog>
  </Stagger>
}
