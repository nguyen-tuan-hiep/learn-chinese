import { useId, type ReactNode } from 'react'
import type { Achievement, Kind } from '@/lib/achievements'
import { bookArt } from '@/lib/art'
import { Baobao, type Mood } from '@/components/mascot/Baobao'

/** A kind's colour, as on iOS. */
export const KIND_COLOR: Record<Kind, string> = { streak: '#ff9600', words: '#1cb0f6', levels: '#58cc02', known: '#ff86d0', reviews: '#00cd9c', time: '#ce82ff' }
const GOLD = '#ffc800'
const MOODS: Mood[] = ['idle', 'happy', 'happy', 'starry', 'cool', 'starry']

/** The darker side a plate stands on. */
const edge = (hex: string) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.83).toString(16).padStart(2, '0')).join('')}`

const PLATES: Record<Exclude<Kind, 'known' | 'time'>, string> = {
  streak: 'M52 8C54 24 84 34 84 58C84 78 70 86 50 86C30 86 16 78 16 58C16 46 22 38 30 31C31 38 34 41 38 43C38 28 43 16 52 8Z',
  words: 'M50 14Q66 22 83 21V52Q83 74 50 87Q17 74 17 52V21Q34 22 50 14Z',
  levels: 'M50 11L85 31V69L50 89L15 69V31Z',
  reviews: 'M50 12L88 50L50 88L12 50Z',
}

/** Each kind's own shape: flame, shield, hexagon, flower, diamond, disc. */
function Plate({ kind, color }: { kind: Kind; color: string }) {
  if (kind === 'time') return <circle cx="50" cy="51" r="41" fill={color} />
  if (kind === 'known') return <g fill={color}>{[[28, 40, 19], [50, 29, 21], [73, 41, 18], [25, 62, 18], [76, 63, 18], [50, 66, 24], [50, 48, 24]].map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />)}</g>
  return <path d={PLATES[kind]} fill={color} stroke={color} strokeWidth="14" strokeLinejoin="round" />
}

const line = (d: string, stroke: string, strokeWidth: number) => <path d={d} fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />

const CAP = <>
  <path d="M12 22V35Q12 41 24 41Q36 41 36 35V22Z" fill="#58a700" /><path d="M12 22V32Q12 38 24 38Q36 38 36 32V22Z" fill="#58cc02" />
  <path d="M24 10L46 21L24 33L2 21Z" fill="#58a700" /><path d="M24 7L46 18L24 29L2 18Z" fill="#89e219" />
  {line('M41 20V33', '#ffb81f', 3)}<ellipse cx="41" cy="36" rx="3.5" ry="4.5" fill="#ffc800" /><ellipse cx="24" cy="17.5" rx="4" ry="2" fill="#58cc02" />
</>

/** What Baobao wears at each step up, in its own 200-point box. */
const HATS: ReactNode[] = [
  null,
  <>{line('M42 98Q100 74 158 98', '#fff', 15)}{line('M42 98Q100 74 158 98', '#ff4b4b', 9)}{line('M40 98L22 88M40 99L24 108', '#ff4b4b', 9)}</>,
  <><path d="M100 12Q106 12 112 18L172 68Q178 76 168 79Q100 94 32 79Q22 76 28 68L88 18Q94 12 100 12Z" fill="#e6a800" /><path d="M100 12Q106 12 112 18L170 66Q174 72 166 73Q100 86 34 73Q26 72 30 66L88 18Q94 12 100 12Z" fill="#ffd900" />{line('M100 22V78M88 30L62 76M112 30L138 76', '#f0b800', 4)}</>,
  <g transform="translate(48 -4) scale(2.2)">{CAP}</g>,
  null,
  <><path d="M56 78L48 24L78 46L100 12L122 46L152 24L144 78Q100 92 56 78Z" fill="#e6a800" /><path d="M57 70L48 24L78 46L100 12L122 46L152 24L143 70Q100 84 57 70Z" fill="#ffd900" />
    {[[48, 22, 7], [100, 11, 8], [152, 22, 7]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#ff4b4b" />)}<circle cx="100" cy="60" r="8" fill="#1cb0f6" /></>,
]

/** What it holds, in a 48-point box: a book, a brain, cards, a clock. The streak's Baobao has both arms up instead. */
const PROPS: Partial<Record<Kind, ReactNode>> = {
  words: <><rect x="8" y="4" width="33" height="41" rx="6" fill="#1899d6" /><rect x="8" y="4" width="33" height="37" rx="6" fill="#1cb0f6" /><rect x="12" y="34" width="29" height="5" rx="2" fill="#fff" /><rect x="15" y="10" width="19" height="16" rx="4" fill="#d9f2ff" />{line('M20 22L24.5 13.5L29 22M21.8 19H27.2', '#1899d6', 2.6)}</>,
  known: <><ellipse cx="24" cy="27" rx="20" ry="17" fill="#d9559f" />{[[14, 18, 9], [25, 13, 9], [35, 19, 9], [12, 28, 9], [24, 25, 11], [36, 29, 8], [22, 34, 8]].map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#ff8cc3" />)}{line('M24 8V38M14 17Q20 18 18 24M12 30Q17 28 20 32M34 17Q29 19 31 24M36 31Q31 29 29 33', '#d9549a', 2.6)}</>,
  reviews: <><g transform="rotate(10 24 40)"><rect x="15" y="5" width="24" height="34" rx="6" fill="#1899d6" /><rect x="15" y="5" width="24" height="31" rx="6" fill="#84d8ff" /></g>
    <g transform="rotate(-8 24 42)"><rect x="9" y="10" width="25" height="34" rx="6" fill="#1899d6" /><rect x="9" y="10" width="25" height="31" rx="6" fill="#1cb0f6" />{line('M15 20H28M21.5 17V20M17 20Q18 29 28 32M26 20Q25 29 15 32', '#fff', 3)}</g></>,
  time: <><circle cx="24" cy="26" r="19" fill="#a568cc" /><circle cx="24" cy="23.5" r="19" fill="#ce82ff" /><circle cx="24" cy="23.5" r="13.5" fill="#fff" />{line('M24 23.5V14.5', '#a568cc', 3.5)}{line('M24 23.5L29 26', '#ff9600', 3.5)}<circle cx="24" cy="23.5" r="2.4" fill="#a568cc" /></>,
}

/**
 * A badge, the iOS app's drawing (Views/Medal.swift): a plate in the kind's shape, Baobao leaning out of it, and the number
 * in fat letters. Each step up (`tier`) gives Baobao something new to wear, ending in a crown and a gold rim. A level's
 * plate holds its painting instead. Grey until earned.
 */
export function Medal({ badge: { kind, goal, book }, tier, earned, className = '' }: { badge: Achievement; tier: number; earned: boolean; className?: string }) {
  const id = useId().replace(/:/g, '')
  const color = KIND_COLOR[kind], rim = !book && tier === 5 ? GOLD : color, held = kind !== 'streak'
  const label = book ? book.name.replace('HSK ', '') : goal >= 1000 && goal % 1000 === 0 ? `${goal / 1000}k` : `${goal}`
  const number = (fill: string, y: number, stroke?: string) => <text x="50" y={y} textAnchor="middle" fontSize="28" fontWeight="900" fill={fill} stroke={stroke} strokeWidth="9.2" strokeLinejoin="round" style={{ fontFamily: 'var(--font-display)' }}>{label}</text>
  // The number keeps its own greys (iOS's): the fade would sink it into the plate.
  const ring = earned ? rim : 'var(--ring)', foot = earned ? edge(rim) : 'var(--foot)', grey = earned ? '' : 'grayscale contrast-50 brightness-[1.4] opacity-60 dark:brightness-[0.65] dark:opacity-100'
  return <span aria-hidden="true" className={`relative block aspect-square [--foot:#b4b4b4] [--num:#fafafa] [--ring:#c7c7c7] dark:[--foot:#4b4b4b] dark:[--num:#8f8f8f] dark:[--ring:#606060] ${className}`}>
    <span className={`absolute inset-0 ${grey}`}>
    <svg viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible">
      <mask id={id}><g transform="translate(50 52) scale(0.85) translate(-50 -52)"><Plate kind={kind} color="#fff" /></g></mask>
      <g transform="translate(0 4)"><Plate kind={kind} color={edge(rim)} /></g>
      <Plate kind={kind} color={rim} />
      <g mask={`url(#${id})`}>
        {book ? <image href={bookArt(book.id)} x="-30" y="5" width="160" height="90" preserveAspectRatio="xMidYMid slice" />
          : <><rect width="100" height="100" fill={color} /><rect width="100" height="100" fill="#fff" opacity="0.62" />{line('M14 74L70 4', '#fff', 12)}{line('M36 84L96 10', '#fff', 5)}</>}
      </g>
    </svg>
    {!book && <span className="absolute top-[1%] left-[7%] size-[86%]"><Baobao mood={MOODS[tier]} pose={{ armL: held ? 0 : 1.9, armR: 1.9 }} className="size-full" /></span>}
    {!book && <svg viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible">
      <g transform="translate(7 1) scale(0.43)">{HATS[tier]}</g>
      <g transform="translate(82 43) rotate(12) scale(0.74) translate(-24 -24)">{PROPS[kind]}</g>
    </svg>}
    </span>
    <svg viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible">
      {number(foot, 95, foot)}{number(ring, 91, ring)}{number(earned ? '#fff' : 'var(--num)', 91)}
    </svg>
  </span>
}
