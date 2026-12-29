import { EllipsisVertical, MonitorDown, Share } from 'lucide-react'
import type { ReactNode } from 'react'
import { SettingsSection } from './SettingsSection'

/** A button of the browser's, shown in the middle of a step. */
const Key = ({ icon: Icon, children }: { icon?: typeof Share; children: ReactNode }) =>
  <b className="whitespace-nowrap font-black text-tint-text">{Icon && <Icon aria-hidden="true" className="mr-1 inline size-[1.1em] align-[-0.15em]" />}{children}</b>

const GUIDES: { id: 'ios' | 'android' | 'mac' | 'desktop'; title: string; steps: ReactNode[] }[] = [
  { id: 'ios', title: 'iPhone and iPad · Safari', steps: [
    <>Open this page in <b>Safari</b>.</>,
    <>Tap <Key icon={Share}>Share</Key>. If you don't see it, tap <Key>•••</Key> first.</>,
    <>Scroll down and tap <Key>Add to Home Screen</Key>.</>,
    <>Keep <Key>Open as Web App</Key> on if it is shown, then tap <Key>Add</Key>.</>,
  ] },
  { id: 'android', title: 'Android · Chrome', steps: [
    <>Tap <Key icon={EllipsisVertical}>Menu</Key> at the top right.</>,
    <>Tap <Key>Add to Home screen</Key>, then <Key>Install</Key>.</>,
  ] },
  { id: 'mac', title: 'Mac · Safari', steps: [
    <>Click <Key icon={Share}>Share</Key> in the toolbar.</>,
    <>Choose <Key>Add to Dock</Key>, then click <Key>Add</Key>.</>,
  ] },
  { id: 'desktop', title: 'Computer · Chrome or Edge', steps: [
    <>Click <Key icon={MonitorDown}>Install</Key> at the right end of the address bar.</>,
    <>Click <Key>Install</Key> again to confirm.</>,
  ] },
]

/** Whose steps come first. An iPad says it is a Mac, but only it has a touch screen. */
function here() {
  const ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return /Macintosh/.test(ua) && !/Chrome|Firefox/.test(ua) ? 'mac' : 'desktop'
}

/** How to put the app on the Home Screen, for each browser, this one's first. */
export function InstallGuide() {
  const mine = here()
  return <>
    <p className="mt-6 px-4 text-subhead font-semibold text-secondary-label">
      It then opens full screen from its own icon, and works offline once it has been opened.
      On iPhone, iPad and in Mac's Safari the installed app starts empty: turn on Sync first to bring your progress over.
    </p>
    {[...GUIDES].sort((a, b) => Number(b.id === mine) - Number(a.id === mine)).map((g) =>
      <SettingsSection key={g.id} title={g.id === mine ? `${g.title} · this device` : g.title}>
        {g.steps.map((step, i) => <div key={i} className="flex items-center gap-3 px-4 py-3">
          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-[#1cb0f6] text-footnote font-black text-white">{i + 1}</span>
          <p className="min-w-0 flex-1 text-body leading-snug">{step}</p>
        </div>)}
      </SettingsSection>)}
  </>
}
