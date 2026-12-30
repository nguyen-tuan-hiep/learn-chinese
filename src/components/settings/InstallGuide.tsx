import { ChevronDown, Ellipsis, EllipsisVertical, MonitorDown, Share, SquarePlus } from 'lucide-react'
import type { ReactNode } from 'react'
import { ART } from './InstallArt'
import { SettingsSection } from './SettingsSection'

/** A button of the browser's, shown in the middle of a step. */
const Key = ({ icon: Icon, children }: { icon?: typeof Share; children: ReactNode }) =>
  <b className="font-black text-tint-text">{Icon && <Icon aria-hidden="true" className="mr-1 inline size-[1.1em] align-[-0.15em]" />}{children}</b>

type Step = [picture: ReactNode, text: ReactNode]
const GUIDES: { id: 'ios' | 'android' | 'mac' | 'desktop'; title: string; steps: Step[]; note?: string }[] = [
  { id: 'ios', title: 'iPhone and iPad · Safari', steps: [
    [ART.iosOpen, <>Open this page in <Key>Safari</Key>.</>],
    [ART.iosMore, <>Tap <Key icon={Ellipsis}>More</Key> beside the address.</>],
    [ART.iosShare, <>Tap <Key icon={Share}>Share</Key>.</>],
    [ART.iosViewMore, <>Tap <Key icon={ChevronDown}>View More</Key>.</>],
    [ART.iosAdd, <>Tap <Key icon={SquarePlus}>Add to Home Screen</Key>.</>],
    [ART.iosConfirm, <>Keep <Key>Open as Web App</Key> on, then tap <Key>Add</Key>.</>],
  ], note: 'Before iOS 26, and on iPad, Share is a button in Safari’s own bar. Without View More, scroll the list down to Add to Home Screen.' },
  { id: 'android', title: 'Android · Chrome', steps: [
    [ART.androidMenu, <>Tap <Key icon={EllipsisVertical}>Menu</Key> at the top right.</>],
    [ART.androidAdd, <>Tap <Key>Install and create shortcut</Key>.</>],
    [ART.androidInstall, <>Tap <Key>Install</Key>.</>],
    [ART.androidConfirm, <>Tap <Key>Install</Key> again to confirm.</>],
  ], note: 'Some versions of Chrome call it Add to Home screen or Install app.' },
  { id: 'mac', title: 'Mac · Safari', steps: [
    [ART.macFile, <>Click <Key>File</Key> in the menu bar.</>],
    [ART.macAdd, <>Choose <Key>Add to Dock</Key>.</>],
    [ART.macConfirm, <>Click <Key>Add</Key>.</>],
  ], note: 'Needs macOS Sonoma or later.' },
  { id: 'desktop', title: 'Computer · Chrome or Edge', steps: [
    [ART.desktopIcon, <>Click <Key icon={MonitorDown}>Install</Key> at the right end of the address bar.</>],
    [ART.desktopConfirm, <>Click <Key>Install</Key> to confirm.</>],
  ], note: 'No icon there? In Chrome, open the menu ⋮ › Cast, save, and share › Install page as app.' },
]

const COLUMNS: Record<number, string> = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4', 6: 'sm:grid-cols-3' }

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
      <SettingsSection key={g.id} footer={g.note} title={g.id === mine ? `${g.title} · this device` : g.title}>
        <ol className={`grid gap-x-4 gap-y-6 p-4 ${g.id === 'ios' || g.id === 'android' ? 'grid-cols-2' : ''} ${COLUMNS[g.steps.length]}`}>
          {g.steps.map(([picture, text], i) => <li key={i} className="flex min-w-0 flex-col gap-3">
            {picture}
            <span className="flex items-start gap-2">
              <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-[#1cb0f6] text-footnote font-black text-white">{i + 1}</span>
              <span className="min-w-0 flex-1 pt-0.5 text-subhead leading-[1.364] font-semibold">{text}</span>
            </span>
          </li>)}
        </ol>
      </SettingsSection>)}
  </>
}
