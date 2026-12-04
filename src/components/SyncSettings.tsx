import { useState } from 'react'
import { Copy, KeyRound, Plus, RefreshCw, Unplug } from 'lucide-react'
import { Button } from './ui/Button'
import { ListRow } from './ui/ListGroup'
import { IconBadge } from './settings/IconBadge'
import { SettingsSection } from './settings/SettingsSection'
import { newSyncKey, normalizeKey, setSyncKey, sync, useSync } from '@/lib/sync'

/** Settings section "Sync": one Sync Key shared by your devices, no account. */
export function SyncSettings() {
  const { key, previous, status, lastSync, error } = useSync()
  const [entering, setEntering] = useState(false)
  const [typed, setTyped] = useState('')
  const [copied, setCopied] = useState(false)
  const pasted = normalizeKey(typed)

  const footer = key
    ? 'Enter this key on your other devices to sync with them. Anyone with the key can see and change your progress, so keep it private.'
    : 'Keep progress the same on the web and your iPhone or iPad. No account: your devices share a private Sync Key.'

  return <SettingsSection title="Sync" footer={footer}>
    {key ? <>
      <ListRow leading={<IconBadge color="var(--color-tint)"><KeyRound /></IconBadge>} title="Sync Key"
        subtitle={<span className="font-mono">{key}</span>}
        trailing={<Button variant="fill" size="sm" onClick={async () => {
          try { await navigator.clipboard.writeText(key); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked; the key is on screen */ }
        }}><Copy className="size-4" />{copied ? 'Copied' : 'Copy'}</Button>} />
      <ListRow leading={<IconBadge color="var(--color-tint)"><RefreshCw /></IconBadge>} title="Sync now"
        subtitle={status === 'syncing' ? 'Syncing…' : error ? <span className="text-danger-text">{error}</span>
          : lastSync ? `Last synced ${new Date(lastSync).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Not synced yet'}
        trailing={<Button variant="fill" size="sm" disabled={status === 'syncing'} onClick={() => void sync()}>Sync</Button>} />
      <ListRow leading={<IconBadge color="var(--color-danger)"><Unplug /></IconBadge>} title={<span className="text-danger-text">Turn off sync</span>}
        subtitle="Progress stays in this browser. If no device syncs for 15 days, the copy on the server is deleted." onClick={() => void setSyncKey(null)} />
    </> : entering ? <div className="min-w-0 px-4 py-3">
      <label htmlFor="sync-key" className="text-subhead font-semibold">Sync Key from your other device</label>
      <input id="sync-key" autoFocus autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)}
        placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
        className="mt-2 w-full rounded-xl bg-fill px-3 py-2.5 font-mono text-body uppercase outline-none focus-visible:ring-2 focus-visible:ring-tint" />
      {typed && !pasted && <p role="alert" className="mt-2 text-footnote text-danger-text">A Sync Key has 32 letters and digits.</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="fill" onClick={() => { setEntering(false); setTyped('') }}>Cancel</Button>
        <Button disabled={!pasted} onClick={() => { void setSyncKey(pasted); setEntering(false); setTyped('') }}>Connect</Button>
      </div>
    </div> : <>
      {previous && <ListRow leading={<IconBadge color="var(--color-tint)"><RefreshCw /></IconBadge>} title="Reconnect"
        subtitle={<>With your previous key <span className="font-mono">{previous.slice(0, 9)}…</span></>}
        trailing={<Button variant="fill" size="sm" onClick={() => void setSyncKey(previous)}>Reconnect</Button>} />}
      <ListRow leading={<IconBadge color="var(--color-tint)"><KeyRound /></IconBadge>} title="Use a key from another device"
        subtitle="Already syncing somewhere? Enter its key" onClick={() => setEntering(true)} />
      <ListRow leading={<IconBadge color="var(--color-tint)"><Plus /></IconBadge>} title="Create a new key"
        subtitle="Only for your first device"
        trailing={<Button variant="fill" size="sm" onClick={() => void setSyncKey(newSyncKey())}>Create</Button>} />
    </>}
  </SettingsSection>
}
