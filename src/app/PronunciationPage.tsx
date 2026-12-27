import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronRight, Volume2 } from 'lucide-react'
import { PinyinChart } from '@/components/pronunciation/PinyinChart'
import { SOUND_GUIDE, SOUND_GROUPS, TONE_GUIDE, type SoundGuide } from '@/data/pronunciationGuide'
import { SpeakButton } from '@/components/hanzi/SpeakButton'
import { ToneContour } from '@/components/hanzi/ToneContour'
import { useStudyTimer } from '@/lib/useStudyTimer'
import { speak } from '@/lib/speech'
import { useSettings } from '@/store/settings'
import { AppIcon, type IconName } from '@/components/ui/AppIcon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Segmented } from '@/components/ui/Segmented'
import { Sheet } from '@/components/ui/Sheet'

type Kind = 'initials' | 'finals'
const TONE_TEXT = ['', 'text-tone1', 'text-tone2', 'text-tone3', 'text-tone4', 'text-tone5']

/** The row to the Pinyin chart (iOS). */
function ChartRow({ open }: { open: () => void }) {
  return <button type="button" onClick={open} className="glass flex w-full cursor-pointer items-center gap-3.5 rounded-[1.375rem]! p-3.5 text-left transition-transform active:scale-[0.98]">
    <span className="grid size-12 shrink-0 place-items-center rounded-[0.875rem] bg-[#1cb0f6] font-pinyin text-headline font-black text-white">pīn</span>
    <span className="min-w-0 flex-1">
      <span className="block font-display text-[1.1875rem] font-black">Pinyin chart</span>
      <span className="block text-subhead font-semibold text-secondary-label">Every syllable, in each of its tones</span>
    </span>
    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-tertiary-label" strokeWidth={3} />
  </button>
}

/** A sound up close (iOS SoundSheet): the letters big, then how it sounds, the mouth, and what to watch. */
function SoundSheet({ sound, onClose }: { sound: SoundGuide | null; onClose: () => void }) {
  const row = (title: string, text: string, icon: IconName) => <div className="glass flex items-center gap-3 rounded-[1.25rem]! px-3.5 py-3">
    <AppIcon name={icon} className="size-9 shrink-0" />
    <div className="min-w-0"><p className="text-footnote font-bold text-secondary-label">{title}</p><p className="text-callout font-semibold">{text}</p></div>
  </div>
  return <Sheet open={!!sound} onClose={onClose} label={sound ? `${sound.label}, as in ${sound.pinyin}` : 'Sound'}>
    {sound && <div className="space-y-3 px-5 pt-7 pb-4">
      <div className="flex items-center gap-3 pr-10">
        <div className="min-w-0 flex-1">
          <p className="font-display text-[3.5rem] leading-none font-black">{sound.label}</p>
          <p className="mt-1 flex gap-1.5 text-secondary-label"><span className="font-pinyin text-title3 font-bold">{sound.pinyin}</span><span lang="zh-CN" className="font-han text-[1.375rem]">{sound.say}</span></p>
        </div>
        <SpeakButton text={sound.say} size="lg" />
      </div>
      {row('Sounds like', sound.approximate, 'ear')}
      {row('Mouth', sound.mouth, 'mouth')}
      {row('Watch out', sound.caution, 'warning')}
    </div>}
  </Sheet>
}

export function PronunciationPage() {
  useStudyTimer()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab')
  const chart = tab === 'chart'
  const kind: Kind = tab === 'finals' ? 'finals' : 'initials'
  // Opening the chart adds a history entry (Back returns); switching Initials/Finals does not.
  const go = (t: string | null) => setParams(t ? { tab: t } : {}, { replace: t !== 'chart' })
  const rate = useSettings((s) => s.speechRate)
  const [open, setOpen] = useState<SoundGuide | null>(null)

  // As the iOS chart: a back circle in the bar, the name beside it, the table below.
  if (chart) return <div className="w-full min-w-0 pt-3 pb-6 sm:pt-4 md:pt-0">
    <div className="mb-3 flex items-center gap-3">
      <button type="button" onClick={() => go(null)} aria-label="Back to Pronunciation" className="liquid-glass liquid-glass-clear grid size-11 shrink-0 cursor-pointer place-items-center rounded-full">
        <AppIcon name="back" className="size-6" />
      </button>
      <h1 className="font-display text-headline font-black">Pinyin chart</h1>
    </div>
    <PinyinChart />
  </div>

  return <div className="mx-auto w-full min-w-0 space-y-4 pt-6 pb-10 sm:pt-8 md:pt-0">
    <PageHeader eyebrow="Tones and pinyin" title="Pronunciation" />
    <h2 className="font-display text-title3 font-black">The tones</h2>
    {/* Two a row on phones, three on wide screens; on phones the lone neutral tone takes the whole row. */}
    <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3">
      {TONE_GUIDE.map((t, i) => <button key={t.tone} type="button" onClick={() => speak(t.say, rate)} aria-label={`${t.label}, ${t.pinyin}. ${t.direction}`}
        className={`glass flex cursor-pointer flex-col items-start gap-2 rounded-[1.625rem]! p-4 text-left transition-transform active:scale-[0.98] ${i === 4 ? 'max-md:col-span-2' : ''}`}>
        <span className="flex w-full items-center justify-between text-footnote font-extrabold text-secondary-label">{t.label}<Volume2 aria-hidden="true" className="size-[1.375rem] text-[#1cb0f6]" strokeWidth={2.5} /></span>
        <span className="flex items-baseline gap-1.5"><span className={`font-pinyin text-[2.125rem] leading-none font-black ${TONE_TEXT[t.tone]}`}>{t.pinyin}</span><span lang="zh-CN" className="font-han text-[1.25rem]">{t.say}</span></span>
        <ToneContour tone={t.tone} size={56} />
        <span className="text-footnote font-bold text-secondary-label">{t.direction}</span>
      </button>)}
    </div>
    <div className="pt-2"><ChartRow open={() => go('chart')} /></div>
    <h2 className="pt-2 font-display text-title3 font-black">Sounds</h2>
    <Segmented fill label="Sounds" value={kind} onChange={(k) => go(k)} options={[{ value: 'initials' as Kind, label: 'Initials' }, { value: 'finals' as Kind, label: 'Finals' }]} />
    {SOUND_GROUPS.map((g) => {
      const sounds = SOUND_GUIDE.filter((s) => s.group === g.id && s.kind === kind)
      if (!sounds.length) return null
      return <section key={g.id} className="space-y-2.5 pt-1">
        <h3 className="pl-1 text-footnote font-bold text-secondary-label">{g.title}</h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(4.625rem,1fr))] gap-x-2.5 gap-y-3.5">
          {sounds.map((s) => <button key={s.id} type="button" onClick={() => { setOpen(s); speak(s.say, rate) }} aria-label={`${s.label}, as in ${s.pinyin}`}
            className="glass flex min-h-[4.25rem] cursor-pointer flex-col items-center justify-center rounded-[1.25rem]! transition-transform active:scale-[0.97]">
            <span className="font-display text-[1.375rem] leading-tight font-extrabold">{s.label}</span>
            <span lang="zh-CN" className="font-han text-[0.9375rem] text-secondary-label">{s.say}</span>
          </button>)}
        </div>
      </section>
    })}
    <SoundSheet sound={open} onClose={() => setOpen(null)} />
  </div>
}
