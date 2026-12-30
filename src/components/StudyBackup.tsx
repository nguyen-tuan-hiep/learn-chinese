import { useRef, useState, type ReactNode } from 'react'
import { exportBackup, parseBackup, restoreBackup, type StudyBackup as Backup } from '@/lib/backup'
import { Button } from './ui/Button'
import { ListRow } from './ui/ListGroup'
import { IconBadge } from './settings/IconBadge'
import { SettingsSection } from './settings/SettingsSection'

/** Export and import the study progress as a JSON file; `children` are the rows after these. */
export function StudyBackup({ children }: { children?: ReactNode }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [pending, setPending] = useState<Backup | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const lock = useRef(false)
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true; setBusy(true); setError(''); setMessage('')
    try { await action() } catch (e) { setError(e instanceof Error ? e.message : 'Could not process the backup file. Please try again.') }
    finally { lock.current = false; setBusy(false) }
  }
  const download = () => run(async () => {
    const backup = await exportBackup()
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `learn-chinese-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('Backup file created. Keep it somewhere easy to find.')
  })
  return <SettingsSection aria-busy={busy}
    footer="A JSON file in the same format as the iPhone app, so you can move progress between them. Voice and appearance settings are not in it.">
    <ListRow leading={<IconBadge icon="upload" />} title={<span className="font-semibold">Export Backup</span>} onClick={() => void download()} />
    {/* The file picker sits in the row, not beside it: a hidden sibling would draw a separator of its own. */}
    <div>
      <ListRow leading={<IconBadge icon="download" />} title={<span className="font-semibold">Restore from Backup</span>} subtitle={fileName || undefined} onClick={() => { if (!busy) fileInput.current?.click() }} />
      <input ref={fileInput} type="file" accept=".json,application/json" aria-label="Choose a file to restore" className="hidden" onChange={(e) => {
        const file = e.target.files?.[0]; e.target.value = ''; setPending(null)
        if (file) {
          setFileName(file.name)
          void run(async () => { if (file.size > 200 * 1024 * 1024) throw new Error('The file is larger than 200 MB.'); setPending(parseBackup(await file.text())) })
        }
      }} />
    </div>
    {pending && <section aria-labelledby="backup-preview-title" className="min-w-0 px-4 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="backup-preview-title" className="text-subhead font-semibold">Backup preview</h3>
        <p className="min-w-0 truncate text-footnote text-secondary-label">{new Date(pending.exportedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</p>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {[[pending.cards.length, 'Cards'], [pending.reviews.length + (pending.archive ?? []).reduce((n, a) => n + a.reps, 0), 'Reviews'], [pending.lessons.length, 'Lessons']].map(([count, label]) => <div key={label} className="min-w-0 rounded-2xl bg-fill px-3 py-2.5">
          <dd className="text-title3 font-semibold tabular-nums">{count}</dd>
          <dt className="truncate text-footnote text-secondary-label">{label}</dt>
        </div>)}
      </dl>
      <p className="mt-2 px-1 text-footnote text-secondary-label">{pending.srsSettings.fsrsModel} · {pending.srsSettings.fsrsWeights.length} parameters · {Math.round(pending.srsSettings.desiredRetention * 100)}% retention</p>
      <div role="note" className="mt-3 flex items-start gap-3 px-1">
        <IconBadge icon="warning" />
        <p className="min-w-0 flex-1 text-footnote leading-relaxed text-secondary-label">Restoring replaces all progress in this browser. Export a backup of it first if you want to keep it.</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="fill" disabled={busy} onClick={() => setPending(null)}>Cancel</Button>
        <Button variant="danger" disabled={busy} onClick={() => run(async () => { await restoreBackup(pending); setPending(null); setMessage('Progress and scheduling settings restored. You can carry on studying.') })}>Replace and restore</Button>
      </div>
    </section>}
    {(busy || message || error) && <div className="min-w-0 px-4 py-3">
      {busy && <p role="status" className="text-subhead">Working…</p>}
      {message && <p role="status" className="break-words text-subhead text-success-text">{message}</p>}
      {error && <p role="alert" className="break-words text-subhead text-danger-text">{error}</p>}
    </div>}
    {children}
  </SettingsSection>
}
