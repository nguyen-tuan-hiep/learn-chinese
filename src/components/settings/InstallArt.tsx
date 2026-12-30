import { ArrowLeft, ArrowRight, Book, Bookmark, BookOpen, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Copy, Download, Ellipsis, EllipsisVertical, FileSearch, Glasses, Hand, History, House, Lock, MonitorDown, Plus, RotateCw, Share, SquarePlus, SquareStack, Star, X, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/*
 * Small drawings of the browser at each step of installing (InstallGuide), in the page's own light or dark colours like
 * the theme previews. The blue ring marks what to press. The iPhone's are drawn from Safari on iOS 26; the others from
 * Google's and Apple's own pictures (support.google.com/chrome/answer/9658361, support.apple.com/104996).
 */

const INK = 'var(--color-label)', SOFT = 'var(--color-secondary-label)', EDGE = 'var(--card-edge)', CARD = 'var(--card-fill)', PAPER = 'var(--color-paper)', FILL = 'var(--color-fill)', BLUE = '#1cb0f6'

const Text = ({ x, y, size = 7, color = INK, anchor, children }: { x: number; y: number; size?: number; color?: string; anchor?: 'middle' | 'end'; children: string }) =>
  <text x={x} y={y} fontSize={size} fontWeight={800} fill={color} textAnchor={anchor}>{children}</text>

/** The site's address, as the browsers show it. */
const SITE = location.hostname.length > 15 ? `${location.hostname.slice(0, 14)}…` : location.hostname

/** What to press at this step. */
const Tap = ({ x, y, w, h, r = 6 }: { x: number; y: number; w: number; h: number; r?: number }) =>
  <rect x={x} y={y} width={w} height={h} rx={r} fill={BLUE} fillOpacity={0.16} stroke={BLUE} strokeWidth={2} className="animate-pulse motion-reduce:animate-none" />

const Icon = ({ of: Of, x, y, size = 10, color = INK }: { of: LucideIcon; x: number; y: number; size?: number; color?: string }) =>
  <Of x={x} y={y} width={size} height={size} color={color} strokeWidth={2.4} />

const AppImage = ({ x, y, size }: { x: number; y: number; size: number }) =>
  <><clipPath id={`app-${x}-${y}`}><rect x={x} y={y} width={size} height={size} rx={size * 0.24} /></clipPath>
    <image href={`${import.meta.env.BASE_URL}icon-192.png`} x={x} y={y} width={size} height={size} clipPath={`url(#app-${x}-${y})`} /></>

/** This app's page, much simplified: a greeting, a lesson with its button, rows. */
const AppPage = ({ x, y, w }: { x: number; y: number; w: number }) => <>
  <AppImage x={x} y={y} size={18} />
  <rect x={x + 23} y={y + 1} width={w - 23} height={16} rx={5} fill={CARD} stroke={EDGE} strokeWidth={1.5} /><Text x={x + 29} y={y + 12}>你好！</Text>
  <rect x={x} y={y + 25} width={w} height={29} rx={6} fill={CARD} stroke={EDGE} strokeWidth={1.5} />
  <rect x={x + 7} y={y + 32} width={w * 0.45} height={3} rx={1.5} fill={INK} /><rect x={x + 7} y={y + 40} width={w - 14} height={8} rx={4} fill="#58cc02" />
  {['#ff9600', '#ce82ff'].map((c, i) => <g key={c}>
    <rect x={x} y={y + 61 + i * 19} width={w} height={14} rx={5} fill={CARD} stroke={EDGE} strokeWidth={1.5} />
    <rect x={x + 5} y={y + 65 + i * 19} width={6} height={6} rx={2} fill={c} /><rect x={x + 16} y={y + 66.5 + i * 19} width={w * 0.5} height={3} rx={1.5} fill={SOFT} />
  </g>)}
</>

const Phone = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 120 196" aria-hidden="true" className="mx-auto h-48 max-w-full font-sans">
  <clipPath id="phone-screen"><rect x={4} y={4} width={112} height={188} rx={17} /></clipPath>
  <g clipPath="url(#phone-screen)"><rect width={120} height={196} fill={PAPER} />{children}</g>
  <rect x={2.5} y={2.5} width={115} height={191} rx={18.5} fill="none" stroke={EDGE} strokeWidth={5} />
  <rect x={46} y={9} width={28} height={7} rx={3.5} fill={INK} />
</svg>

const LIGHTS = ['#ff5f57', '#febc2e', '#28c840']
const Computer = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 200 134" aria-hidden="true" className="mx-auto w-full max-w-64 font-sans">
  <clipPath id="computer-screen"><rect x={2} y={2} width={196} height={130} rx={10} /></clipPath>
  <g clipPath="url(#computer-screen)"><rect width={200} height={134} fill={PAPER} />{children}</g>
  <rect x={1.5} y={1.5} width={197} height={131} rx={10.5} fill="none" stroke={EDGE} strokeWidth={3} />
</svg>

/** The page behind an open menu or sheet. */
const Dim = ({ y = 0 }: { y?: number }) => <rect y={y} width={200} height={200} fill="#000" fillOpacity={0.28} />

/** A menu's rows, icon first, the one to press ringed. */
const Rows = ({ x, y, w, rows, press }: { x: number; y: number; w: number; rows: [string, LucideIcon][]; press: number }) => <>
  <rect x={x} y={y} width={w} height={rows.length * 16} rx={8} fill={CARD} stroke={EDGE} strokeWidth={1.5} />
  {rows.map(([name, icon], i) => <g key={name}>
    {i === press && <Tap x={x + 1} y={y + i * 16 + 1} w={w - 2} h={14} />}
    <Icon of={icon} x={x + 6} y={y + i * 16 + 3.5} size={9} color={i === press ? INK : SOFT} />
    <Text x={x + 19} y={y + i * 16 + 10.5} size={name.length > 22 ? 5.6 : 6.2} color={i === press ? INK : SOFT}>{name}</Text>
  </g>)}
</>

const Pill = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={CARD} stroke={EDGE} strokeWidth={1.2} />

/** iOS 26: back, the address and ••• float over the foot of the page. */
const SafariBar = () => <>
  <Pill x={11} y={169} w={15} h={15} /><Icon of={ChevronLeft} x={13.5} y={171.5} color={SOFT} />
  <Pill x={29} y={169} w={62} h={15} /><Text x={60} y={178.7} size={5.8} anchor="middle">{SITE}</Text>
  <Pill x={94} y={169} w={15} h={15} /><Icon of={Ellipsis} x={96.5} y={171.5} />
</>

/** The top of the share sheet: the page, apps to send it to, and four round actions, the last of which opens the rest. */
const ShareSheet = ({ y, open }: { y: number; open: boolean }) => <>
  <rect x={open ? 4 : 6} y={y} width={open ? 112 : 108} height={200} rx={14} fill={PAPER} /><rect x={open ? 4 : 6} y={y} width={open ? 112 : 108} height={200} rx={14} fill={FILL} fillOpacity={0.5} />
  <AppImage x={14} y={y + 9} size={17} /><Text x={36} y={y + 16}>Baobao</Text><Text x={36} y={y + 23.5} size={5.2} color={SOFT}>{SITE}</Text>
  {['#ff4b4b', '#1cb0f6', '#ffc800'].map((c, i) => <rect key={c} x={14 + i * 25} y={y + 34} width={17} height={17} rx={5} fill={c} fillOpacity={0.75} />)}
  {([['Copy', Copy], ['Bookmark', Bookmark], ['Reading', Glasses], open ? ['View Less', ChevronUp] : ['View More', ChevronDown]] as [string, LucideIcon][]).map(([name, icon], i) => <g key={name}>
    <circle cx={22 + i * 25.5} cy={y + 68} r={9} fill={EDGE} /><Icon of={icon} x={17 + i * 25.5} y={y + 63} /><Text x={22 + i * 25.5} y={y + 84} size={4.6} anchor="middle">{name}</Text>
  </g>)}
</>

/** Android Chrome's bar: home, the address, a new tab, the tabs, and the menu. */
const ChromeBar = () => <>
  <rect width={120} height={40} fill={FILL} />
  <Icon of={House} x={10} y={24} size={9} color={SOFT} /><Pill x={23} y={21.5} w={45} h={14} /><Text x={29} y={30.6} size={5.4} color={SOFT}>{SITE.slice(0, 11)}</Text>
  <Icon of={Plus} x={72} y={23.5} color={SOFT} /><rect x={86} y={24.5} width={8} height={8} rx={2} fill="none" stroke={SOFT} strokeWidth={1.3} /><Icon of={EllipsisVertical} x={98} y={23} size={11} />
</>

/** The Mac's menu bar over Safari's window. */
const SafariWindow = () => <>
  <rect width={200} height={14} fill={CARD} /><Text x={10} y={10} size={6.5}>Safari</Text><Text x={39} y={10} size={6.5}>File</Text>{['Edit', 'View', 'History'].map((m, i) => <Text key={m} x={[59, 79, 101][i]} y={10} size={6.5} color={SOFT}>{m}</Text>)}
  <rect x={10} y={20} width={180} height={130} rx={8} fill={PAPER} stroke={EDGE} strokeWidth={1.5} />
  {LIGHTS.map((c, i) => <circle key={c} cx={19 + i * 7} cy={29} r={2.3} fill={c} />)}
  <Pill x={65} y={23.5} w={70} h={11} /><Text x={100} y={31} size={5.4} anchor="middle" color={SOFT}>{SITE}</Text>
  <Icon of={Plus} x={152} y={24.5} size={9} color={SOFT} /><Icon of={Share} x={164} y={24.5} size={9} color={SOFT} /><Icon of={SquareStack} x={176} y={24.5} size={9} color={SOFT} />
  <AppPage x={55} y={41} w={90} />
</>

/** Computer Chrome: the tab, then back, forward, reload, the address with the install icon at its right end, and the menu. */
const ChromeWindow = () => <>
  <rect width={200} height={36} fill={FILL} />{LIGHTS.map((c, i) => <circle key={c} cx={12 + i * 8} cy={10} r={2.7} fill={c} />)}
  <path d="M40 18v-9a5 5 0 0 1 5-5h52a5 5 0 0 1 5 5v9z" fill={PAPER} /><AppImage x={45} y={7} size={8} /><Text x={56} y={13.2} size={5.8}>Baobao</Text><Icon of={X} x={91} y={7.5} size={7} color={SOFT} />
  <rect y={18} width={200} height={18} fill={PAPER} />
  {[ArrowLeft, ArrowRight, RotateCw].map((I, i) => <Icon key={i} of={I} x={8 + i * 12} y={22.5} size={9} color={SOFT} />)}
  <rect x={46} y={20.5} width={136} height={13} rx={6.5} fill={FILL} /><Icon of={Lock} x={51} y={23.5} size={7} color={SOFT} /><Text x={62} y={29.2} size={5.8} color={SOFT}>{SITE}</Text>
  <Icon of={MonitorDown} x={154} y={22} /><Icon of={Star} x={169} y={22.5} size={9} color={SOFT} /><Icon of={EllipsisVertical} x={185} y={22} color={SOFT} />
  <AppPage x={50} y={44} w={100} />
</>

export const ART = {
  iosOpen: <Phone>
    {['#ffc800', '#ff4b4b', '#58cc02', '#ce82ff', '#ff9600', '#2ec4b6', '#ff86d0', '#7a8b99'].map((c, i) => <rect key={c} x={15 + (i % 4) * 24} y={28 + Math.floor(i / 4) * 27} width={18} height={18} rx={5} fill={c} fillOpacity={0.75} />)}
    <rect x={10} y={156} width={100} height={30} rx={13} fill={FILL} />
    {['#58cc02', '#7a8b99', '#ff4b4b'].map((c, i) => <rect key={c} x={[15, 63, 87][i]} y={162} width={18} height={18} rx={5} fill={c} fillOpacity={0.75} />)}
    {/* Safari's compass: a blue dial, a needle half red and half white. */}
    <rect x={39} y={162} width={18} height={18} rx={5} fill="#fff" stroke={EDGE} /><circle cx={48} cy={171} r={7.2} fill="#1e90f5" /><path d="M52.6 166.4 49.3 172.3 46.7 169.7z" fill="#ff3b30" /><path d="M43.4 175.6 46.7 169.7 49.3 172.3z" fill="#fff" />
    <Tap x={35.5} y={158.5} w={25} h={25} r={8} />
  </Phone>,
  iosMore: <Phone><AppPage x={14} y={26} w={92} /><SafariBar /><Tap x={91.5} y={166.5} w={20} h={20} r={10} /></Phone>,
  iosShare: <Phone><AppPage x={14} y={26} w={92} /><Rows x={26} y={102} w={84} press={0} rows={[['Share', Share], ['Add to Bookmarks', Bookmark], ['Add Bookmark to…', BookOpen], ['New Tab', Plus], ['New Private Tab', Hand]]} /></Phone>,
  iosViewMore: <Phone><AppPage x={14} y={26} w={92} /><Dim /><ShareSheet y={98} open={false} /><Tap x={86} y={154} w={25} h={33} r={7} /></Phone>,
  iosAdd: <Phone><Dim /><ShareSheet y={20} open /><Rows x={10} y={112} w={100} press={3} rows={[['Add Bookmark to…', Book], ['Add to Favorites', Star], ['Find on Page', FileSearch], ['Add to Home Screen', SquarePlus]]} /></Phone>,
  iosConfirm: <Phone>
    <Dim /><rect y={20} width={120} height={180} rx={14} fill={PAPER} /><rect y={20} width={120} height={180} rx={14} fill={FILL} />
    <Pill x={9} y={25} w={14} h={14} /><Icon of={X} x={11.5} y={27.5} size={9} />
    <Text x={55} y={34.2} size={5.8} anchor="middle">Add to Home Screen</Text>
    <rect x={88} y={25} width={21} height={14} rx={7} fill="#0a84ff" /><Text x={98.5} y={34.4} size={6.5} anchor="middle" color="#fff">Add</Text><Tap x={85} y={22} w={27} h={20} r={10} />
    <rect y={49} width={120} height={32} fill={CARD} /><AppImage x={11} y={55} size={20} /><Text x={38} y={62}>Baobao</Text><rect x={38} y={66} width={82} height={1} fill={EDGE} /><Text x={38} y={75.5} size={5.4} color={SOFT}>{SITE}</Text>
    <rect y={91} width={120} height={18} fill={CARD} /><Text x={11} y={102.5} size={6.2}>Open as Web App</Text>
    <rect x={89} y={94.5} width={19} height={11} rx={5.5} fill="#34c759" /><circle cx={102} cy={100} r={4.4} fill="#fff" />
  </Phone>,
  androidMenu: <Phone><AppPage x={14} y={48} w={92} /><ChromeBar /><Tap x={94.5} y={19.5} w={18} h={18} /></Phone>,
  androidAdd: <Phone><AppPage x={14} y={48} w={92} /><ChromeBar /><Rows x={11} y={22} w={101} press={4} rows={[['New tab', Plus], ['History', History], ['Downloads', Download], ['Bookmarks', Star], ['Install and create shortcut', MonitorDown]]} /></Phone>,
  androidInstall: <Phone>
    <AppPage x={14} y={48} w={92} /><ChromeBar /><Dim /><rect y={112} width={120} height={90} rx={12} fill={PAPER} />
    <Text x={60} y={126} anchor="middle">Add to home screen</Text>
    <rect x={12} y={133} width={96} height={46} rx={9} fill={CARD} stroke={EDGE} strokeWidth={1.5} /><rect x={12} y={155.5} width={96} height={1} fill={EDGE} />
    {['Install', 'Create shortcut'].map((name, i) => <g key={name}><AppImage x={18} y={137 + i * 23} size={14} /><Text x={38} y={146.5 + i * 23} size={6.5} color={i ? SOFT : INK}>{name}</Text><Icon of={ChevronRight} x={95} y={139.5 + i * 23} size={9} color={SOFT} /></g>)}
    <Tap x={13} y={134} w={94} h={20.5} r={8} />
  </Phone>,
  androidConfirm: <Phone>
    <AppPage x={14} y={48} w={92} /><ChromeBar /><Dim /><rect x={10} y={76} width={100} height={60} rx={12} fill={CARD} stroke={EDGE} strokeWidth={1.5} />
    <Text x={19} y={90} size={7.5}>Install app</Text><AppImage x={19} y={97} size={16} /><Text x={40} y={104}>Baobao</Text><Text x={40} y={111.5} size={5.2} color={SOFT}>{SITE}</Text>
    <Text x={64} y={127.5} size={6.5} anchor="middle" color={BLUE}>Cancel</Text><Text x={92} y={127.5} size={6.5} anchor="middle" color={BLUE}>Install</Text><Tap x={77} y={117.5} w={30} h={15} r={7.5} />
  </Phone>,
  macFile: <Computer><SafariWindow /><Tap x={34} y={2.5} w={21} h={11} r={4} /></Computer>,
  macAdd: <Computer><SafariWindow /><rect x={34} y={2.5} width={21} height={11} rx={4} fill={BLUE} fillOpacity={0.3} />
    <rect x={34} y={15} width={82} height={62} rx={7} fill={CARD} stroke={EDGE} strokeWidth={1.5} />
    {['New Window', 'Open Location…', 'Save As…', 'Add to Dock…'].map((name, i) => <Text key={name} x={42} y={26 + i * 14.5} size={6.5} color={i === 3 ? INK : SOFT}>{name}</Text>)}<Tap x={36} y={60} w={78} h={14} r={5} /></Computer>,
  macConfirm: <Computer><SafariWindow /><Dim y={14} />
    <rect x={42} y={42} width={116} height={68} rx={9} fill={CARD} stroke={EDGE} strokeWidth={1.5} /><Text x={50} y={54}>Add to Dock</Text>
    <rect x={49} y={59} width={102} height={28} rx={5} fill={FILL} /><AppImage x={54} y={64} size={18} />
    {['Baobao', SITE].map((t, i) => <g key={t}><rect x={78} y={62.5 + i * 11.5} width={68} height={9.5} rx={2.5} fill={CARD} stroke={EDGE} /><Text x={82} y={69.5 + i * 11.5} size={5.6} color={i ? SOFT : INK}>{t}</Text></g>)}
    <rect x={92} y={93} width={27} height={11} rx={5.5} fill={FILL} /><Text x={105.5} y={100.8} size={6} anchor="middle">Cancel</Text>
    <rect x={124} y={93} width={27} height={11} rx={5.5} fill="#0a84ff" /><Text x={137.5} y={100.8} size={6} anchor="middle" color="#fff">Add</Text><Tap x={121} y={90} w={33} h={17} r={8.5} />
  </Computer>,
  desktopIcon: <Computer><ChromeWindow /><Tap x={150.5} y={18.5} w={17} h={17} /></Computer>,
  desktopConfirm: <Computer><ChromeWindow />
    <rect x={74} y={39} width={112} height={60} rx={9} fill={CARD} stroke={EDGE} strokeWidth={1.5} /><Text x={83} y={52} size={7.5}>Install app</Text>
    <AppImage x={83} y={58} size={16} /><Text x={104} y={65}>Baobao</Text><Text x={104} y={72.5} size={5.2} color={SOFT}>{SITE}</Text>
    <rect x={108} y={80} width={33} height={13} rx={6.5} fill="none" stroke={BLUE} strokeOpacity={0.5} /><Text x={124.5} y={88.8} size={6.2} anchor="middle" color={BLUE}>Cancel</Text>
    <rect x={146} y={80} width={33} height={13} rx={6.5} fill={BLUE} /><Text x={162.5} y={88.8} size={6.2} anchor="middle" color="#fff">Install</Text><Tap x={143} y={77} w={39} h={19} r={9.5} />
  </Computer>,
}
