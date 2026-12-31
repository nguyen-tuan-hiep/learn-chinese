import { Mark } from '@/components/ui/GlyphIcons'
import { installed } from '@/lib/installed'
import { playSfx } from '@/lib/sfx'
import { useEffect, useState, type ReactNode } from 'react'
import { BackBar } from '@/components/ui/BackBar'
import { Navigate, useParams } from 'react-router-dom'
import { ListRow } from '@/components/ui/ListGroup'
import { LargeTitle } from '@/components/ui/PageHeader'
import { Stagger } from '@/components/ui/motion'
import { StudyBackup } from '@/components/StudyBackup'
import { SyncSettings } from '@/components/SyncSettings'
import { IconBadge } from '@/components/settings/IconBadge'
import { AppearanceSettings } from '@/components/settings/Appearance'
import type { IconName } from '@/components/ui/AppIcon'
import type { PoseName } from '@/components/mascot/poses'
import { AISetup } from '@/components/settings/AISetup'
import { eraseKept, getKey, keptSize, useGemini } from '@/lib/gemini'
import { askFirst } from '@/components/ui/Confirm'
import { useSync } from '@/lib/sync'
import { InstallGuide } from '@/components/settings/InstallGuide'
import { SrsSettings } from '@/components/settings/SrsSettings'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { ValueRow } from '@/components/settings/ValueRow'
import { startAchievementsOver } from '@/lib/achievements'
import { db } from '@/lib/db'
import { renewDevice, setSyncKey } from '@/lib/sync'
import { chineseVoices, currentVoiceName, hasChineseVoice, setPreferredVoice, speak } from '@/lib/speech'
import { useSettings } from '@/store/settings'


/** The pages Settings is split into, one per topic, as on iOS (SettingsPage). */
const PAGES = {
  goals: { title: 'Daily Goal', icon: 'target', pose: 'goal' },
  repetition: { title: 'Spaced Repetition', icon: 'brain', pose: 'cards' },
  appearance: { title: 'Appearance', icon: 'theme', pose: 'paint' },
  sound: { title: 'Sound & Voice', icon: 'sound', pose: 'headphones' },
  ai: { title: 'AI', icon: 'ai', pose: 'key' },
  sync: { title: 'Sync', icon: 'cloud', pose: 'sync' },
  data: { title: 'Backup & Data', icon: 'backup', pose: 'backup' },
  install: { title: 'Install App', icon: 'phone', pose: 'reading' },
} satisfies Record<string, { title: string; icon: IconName; pose: PoseName }>
type Page = keyof typeof PAGES

/** A row of the index: the page's icon and name, what it is set to now, and a chevron. */
function PageLink({ page, value }: { page: Page; value?: ReactNode }) {
  const { title, icon } = PAGES[page]
  return <ListRow to={`/settings/${page}`} leading={<IconBadge icon={icon} />} title={<span className="font-semibold">{title}</span>}
    trailing={<span className="flex items-center gap-2 text-body text-secondary-label tabular-nums">{value}<Mark name="chevron" className="size-4 text-tertiary-label" /></span>} />
}

/** Settings: the list of its pages (`/settings`), or one of them (`/settings/:page`). */
export function SettingsPage() {
  const { page } = useParams()
  const s = useSettings()
  const sync = useSync()
  if (page && !(page in PAGES)) return <Navigate to="/settings" replace />
  if (page) return <SettingsSubpage page={page as Page} />
  return <div className="mx-auto w-full min-w-0 pt-3 pb-10 sm:pt-4 md:pt-0">
    <LargeTitle eyebrow="Make it yours" title="Settings" pose="settings" />
    <Stagger gap={0.07} className="-mt-1.5 flow-root">
      <SettingsSection title="Learning">
        <PageLink page="goals" value={`${s.dailyMinutes} min`} />
        <PageLink page="repetition" value={`${Math.round(s.desiredRetention * 100)}%`} />
      </SettingsSection>
      <SettingsSection title="App">
        <PageLink page="appearance" value={s.theme[0].toUpperCase() + s.theme.slice(1)} />
        <PageLink page="sound" value={`${s.speechRate}×`} />
        <PageLink page="ai" value={getKey() ? 'Gemini' : 'No key'} />
        {!installed() && <PageLink page="install" />}
      </SettingsSection>
      <SettingsSection title="Your progress">
        <PageLink page="sync" value={sync.error ? 'Error' : sync.key ? 'On' : 'Off'} />
        <PageLink page="data" />
      </SettingsSection>
    </Stagger>
  </div>
}

/** One page of Settings, with a way back to the list. */
function SettingsSubpage({ page }: { page: Page }) {
  const { title, pose } = PAGES[page]
  return <div className="mx-auto w-full min-w-0 pb-10">
    <BackBar to="/settings" label="Back to Settings" icon={PAGES[page].icon} />
    <LargeTitle eyebrow={page === 'repetition' ? 'Settings · FSRS-6' : page === 'ai' ? 'Gemini' : 'Settings'} title={title} pose={pose} />
    <Stagger gap={0.07} className="-mt-1.5 flow-root">
      {page === 'goals' && <GoalSettings />}
      {page === 'repetition' && <SrsSettings />}
      {page === 'appearance' && <AppearanceSettings />}
      {page === 'sound' && <SoundSettings />}
      {page === 'ai' && <div className="pt-5"><AISetup /></div>}
      {page === 'sync' && <SyncSettings />}
      {page === 'data' && <DataSettings />}
      {page === 'install' && <InstallGuide />}
    </Stagger>
  </div>
}

function GoalSettings() {
  const s = useSettings()
  return <SettingsSection footer="Minutes of study a day; Home and the streak count toward it.">
    <ValueRow title="Daily goal" icon="target" value={s.dailyMinutes} values={[5, 10, 15, 20, 30, 45, 60]} text={(v) => `${v} min`} label={String} onChange={(dailyMinutes) => s.set({ dailyMinutes })} />
  </SettingsSection>
}

function SoundSettings() {
  const s = useSettings()
  const [voices, setVoices] = useState(() => chineseVoices())
  const [, refresh] = useState(0)

  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const update = () => setVoices(chineseVoices())
    speechSynthesis.addEventListener('voiceschanged', update)
    return () => speechSynthesis.removeEventListener('voiceschanged', update)
  }, [])

  return (
  <>
  <SettingsSection title="Voice" clip={false}>
    <ValueRow title="Speed" icon="speed" value={s.speechRate} values={[0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2]} text={(v) => `${v.toFixed(1)}×`}
      label={(v) => (Math.round(v * 10) % 2 ? null : `${v.toFixed(1)}×`)} onChange={(speechRate) => s.set({ speechRate })} />
    <ListRow
      leading={<IconBadge icon="mouth" />}
      title={<span className="font-semibold">Voice</span>}
      subtitle={`In use: ${currentVoiceName() ?? 'none'}`}
      trailing={
        <select
          aria-label="Chinese voice"
          value={s.voice ?? ''}
          onChange={(e) => {
            const v = e.target.value || null
            setPreferredVoice(v)
            s.set({ voice: v })
          }}
          className="min-h-10 max-w-[48%] cursor-pointer truncate rounded-full bg-fill px-3 text-subhead text-label"
        >
          <option value="">Automatic</option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name.replace(' (Chinese (China mainland))', '')}
            </option>
          ))}
        </select>
      }
    />
    <ListRow
      leading={<IconBadge icon="speaker" />}
      title={<span className="font-semibold">Test Voice</span>}
      onClick={async () => (await speak('你好，欢迎学习中文', s.speechRate), refresh((n) => n + 1))}
    />
    {!hasChineseVoice() && (
      <div role="status" className="flex items-start gap-3 bg-warning-soft px-4 py-3">
        <IconBadge icon="warning" />
        <p className="min-w-0 flex-1 text-subhead leading-relaxed">
          <b>No Chinese voice is available.</b> On macOS: System Settings → Accessibility → Spoken Content → System Voice → Manage Voices → add
          Chinese (China mainland), for example Tingting. Then reload the page.
        </p>
      </div>
    )}
  </SettingsSection>
  <SettingsSection title="Effects" footer="Short sounds when you learn words, answer a card, finish a lesson, reach your daily goal or tap an event's scene on Home. The voice that reads words aloud stays on.">
    <ListRow
      leading={<IconBadge icon="note" />}
      title={<span className="font-semibold">Sound effects</span>}
      trailing={<button type="button" role="switch" aria-checked={s.soundEffects} aria-label="Sound effects"
        onClick={() => { s.set({ soundEffects: !s.soundEffects }); void playSfx('learned') }}
        className={`flex h-8 w-13 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${s.soundEffects ? 'bg-tint' : 'bg-separator'}`}>
        <span className={`size-7 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.25)] transition-transform duration-200 ${s.soundEffects ? 'translate-x-5' : ''}`} />
      </button>}
    />
  </SettingsSection>
  </>
  )
}

const fileSize = (bytes: number) => bytes < 1000 ? `${bytes} bytes` : bytes < 1e6 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(1)} MB`

/** Deletes what the AI wrote, with the space it takes (iOS Backup & Data › On this device). */
function AIData() {
  useGemini()
  const size = keptSize()
  const erase = async () => {
    if (await askFirst({ title: 'Delete all AI data?', text: 'Every chat, word explanation and lesson dialogue is deleted from this browser. This cannot be undone. Your learning progress and Gemini key stay.', yes: 'Delete', danger: true })) eraseKept()
  }
  return <SettingsSection title="On this device" footer="AI answers are kept only in this browser: they are not synced and not in a backup.">
    <ListRow leading={<IconBadge icon="aiErase" />} title={<span className={size ? 'font-semibold text-danger-text' : 'font-semibold text-secondary-label'}>Delete AI Data</span>}
      trailing={<span className="text-body text-secondary-label tabular-nums">{size ? fileSize(size) : 'None'}</span>} onClick={size ? () => void erase() : undefined} />
  </SettingsSection>
}

async function eraseProgress() {
  if (!await askFirst({ title: 'Erase all progress?', text: 'Learned words, saved words, review history, study time and achievements are deleted. This cannot be undone. Export a backup first to keep a copy. Sync is turned off; your other devices keep their progress.', yes: 'Erase', danger: true })) return
  startAchievementsOver()
  // All at once, so no badge is earned again from progress half erased.
  const all = [db.cards, db.reviews, db.archive, db.days, db.lessonState, db.remoteDays, db.saved, db.lists, db.earned]
  await db.transaction('rw', all, () => Promise.all(all.map((t) => t.clear())))
  // Clearing writes no records, so sync would leave this browser empty and out of step: turn it off instead.
  await setSyncKey(null)
  renewDevice()
}

function DataSettings() {
  return <>
    <StudyBackup>
      <ListRow leading={<IconBadge icon="trash" />} title={<span className="font-semibold text-danger-text">Erase All Progress</span>} onClick={() => void eraseProgress()} />
    </StudyBackup>
  <AIData />
  </>
}
