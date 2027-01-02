import { ListRow } from '@/components/ui/ListGroup'
import { IconBadge } from './IconBadge'
import { SettingsSection } from './SettingsSection'
import { ValueRow } from './ValueRow'
import { DEFAULT_SRS_SETTINGS, useSettings } from '@/store/settings'

/** The small, high-impact subset of Anki's deck options that this app supports. */
export function SrsSettings() {
  const s = useSettings()
  const retention = Math.round(s.desiredRetention * 100)
  const retentionNote = retention >= 97
    ? 'Very high retention can increase the review workload sharply.'
    : retention < 85
      ? 'Fewer reviews, but you are more likely to forget cards between sessions.'
      : 'Higher retention means shorter intervals and more reviews.'

  return <SettingsSection footer={`${retentionNote} Changes apply to future answers; cards already scheduled keep their dates.`}>
    <ValueRow title="Desired retention" icon="brain" value={retention} values={[80, 85, 90, 95, 97, 99]} text={(v) => `${v}%`} note={retentionNote} onChange={(v) => s.set({ desiredRetention: v / 100 })} />
    <ValueRow title="New words a day" icon="cards" value={s.newCardsPerDay} values={[5, 10, 15, 20, 30]} text={String} stepper onChange={(newCardsPerDay) => s.set({ newCardsPerDay })} />
    <ValueRow title="Maximum interval" icon="calendar" value={s.maximumInterval} values={[365, 1095, 1825, 2920, 3650]}
      text={(v) => { const years = Math.floor(v / 365); return years === 1 ? '1 year' : `${years} years` }} label={(v) => `${v / 365}y`} onChange={(maximumInterval) => s.set({ maximumInterval })} />
    <ValueRow title="Learn ahead" icon="forward" value={s.learnAheadMinutes} values={[0, 10, 20, 30, 60]} text={(v) => (v ? `${v} min` : 'Off')} label={(v) => (v ? `${v}m` : 'Off')} onChange={(learnAheadMinutes) => s.set({ learnAheadMinutes })} />
    <ListRow leading={<IconBadge icon="reset" />} title={<span className="font-semibold">Restore Defaults</span>} onClick={() => s.set({ ...DEFAULT_SRS_SETTINGS })} />
  </SettingsSection>
}
