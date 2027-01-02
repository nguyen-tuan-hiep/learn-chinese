import { useState, type ReactNode } from 'react'
import { Button } from './ui/Button'
import { askFirst } from './ui/Confirm'
import { TextField } from './ui/Field'
import { ListRow } from './ui/ListGroup'
import { IconBadge } from './settings/IconBadge'
import { SettingsSection } from './settings/SettingsSection'
import { forgetSyncKey, newSyncKey, normalizeKey, setSyncKey, sync, useSync } from '@/lib/sync'

/** Settings section "Sync": one Sync Key shared by your devices, no account. */
export function SyncSettings() {
  const { key, previous, status, lastSync, error } = useSync()
  const [entering, setEntering] = useState(false)
  const [typed, setTyped] = useState('')
  const [copied, setCopied] = useState(false)
  const pasted = normalizeKey(typed)

  const footer = key
    ? 'Enter this key on your other devices to sync with them. Anyone with the key can see and change your progress, so keep it private.'
    : 'Keep progress the same on the web and your iPhone or iPad. No account: your devices share a private Sync Key. Create a new key only on your first device.'

  const value = (v: ReactNode) => <span className="text-body tabular-nums text-secondary-label">{v}</span>
  return <SettingsSection footer={error ? <span className="text-danger-text">{error}</span> : footer}>
    {key ? <>
      <ListRow leading={<IconBadge icon="sync" />} title={<span className="font-semibold">Sync Now</span>} onClick={() => { if (status !== 'syncing') void sync() }}
        trailing={value(status === 'syncing' ? 'Syncing…' : lastSync ? new Date(lastSync).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Not yet')} />
      <ListRow leading={<IconBadge icon="copy" />} title={<span className="font-semibold">Copy Sync Key</span>} subtitle={<span className="font-mono select-all">{key}</span>} trailing={copied ? value('Copied') : undefined} onClick={async () => {
        try { await navigator.clipboard.writeText(key); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked; the key is on screen */ }
      }} />
      <ListRow leading={<IconBadge icon="cloud" />} title={<span className="font-semibold text-danger-text">Turn Off Sync</span>}
        subtitle="Progress stays in this browser. If no device syncs for 15 days, the copy on the server is deleted." onClick={async () => { if (await askFirst({ title: 'Turn off sync?', text: 'This browser stops syncing with your other devices. Progress stays here and on them.', yes: 'Turn off', danger: true })) void setSyncKey(null) }} />
    </> : entering ? <div className="min-w-0 px-4 py-3">
      <label htmlFor="sync-key" className="text-subhead font-semibold">Sync Key from your other device</label>
      <TextField id="sync-key" autoFocus autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)}
        placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
        className="mt-2 w-full font-mono text-body uppercase" />
      {typed && !pasted && <p role="alert" className="mt-2 text-footnote text-danger-text">A Sync Key has 32 letters and digits.</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="fill" onClick={() => { setEntering(false); setTyped('') }}>Cancel</Button>
        <Button disabled={!pasted} onClick={() => { void setSyncKey(pasted); setEntering(false); setTyped('') }}>Connect</Button>
      </div>
    </div> : <>
      {previous && <ListRow leading={<IconBadge icon="sync" />} title={<span className="font-semibold">Reconnect</span>} trailing={value(<span className="font-mono">{previous.slice(0, 9)}…</span>)} onClick={() => void setSyncKey(previous)} />}
      {previous && <ListRow leading={<IconBadge icon="trash" />} title={<span className="font-semibold text-danger-text">Forget This Key</span>}
        onClick={async () => { if (await askFirst({ title: 'Forget this key?', text: 'Progress stays in this browser. To sync again you need the key from another device or a copy of it. Without one, nobody can open the copy on the server.', yes: 'Forget', danger: true })) forgetSyncKey() }} />}
      <ListRow leading={<IconBadge icon="key" />} title={<span className="font-semibold">Use a Key from Another Device</span>} onClick={() => setEntering(true)} />
      <ListRow leading={<IconBadge icon="plus" />} title={<span className="font-semibold">Create a New Key</span>} onClick={() => void setSyncKey(newSyncKey())} />
    </>}
  </SettingsSection>
}
