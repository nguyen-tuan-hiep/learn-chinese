import { motion } from 'framer-motion'
import { useId, useLayoutEffect, useRef } from 'react'
import { fit } from '@/lib/gfx'
import { useSettings, type MascotName } from '@/store/settings'
import { paintMascot } from './mascots'

/** Baobao's faces, as the iOS app draws them (Shared/BaobaoMark.swift). */
export type Mood = 'idle' | 'happy' | 'sad' | 'thinking' | 'starry' | 'cool'

/**
 * Baobao's moving parts, for animating it: how far each arm is raised (radians), the pleated top's stretch,
 * how far above its eyes the sunglasses sit (in the 200-point box), and how flame-lit it is (0 to 1).
 */
export interface Pose { armL?: number; armR?: number; top?: number; glassesY?: number; warmth?: number }

const BUN = 'M28 140C28 88 60 54 100 54C140 54 172 88 172 140C172 160 148 168 100 168C52 168 28 160 28 140Z'
const MOUTH = 'M87 126H113Q111 145 100 145Q89 145 87 126Z'
const INK = '#3a2418', CHEEK = '#f8a3a6', MOUTH_FILL = '#b8473f', TONGUE = '#f08a82', DROP = '#7cc4ff', STAR = '#ff9d35'

/** A dough colour warmed toward its flame-lit shade. */
function warm(a: number, b: number, t: number) {
  const k = Math.min(Math.max(t, 0), 1)
  const ch = (x: number, s: number) => (x >> s) & 0xff
  const mix = (s: number) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * k)
  return `rgb(${mix(16)} ${mix(8)} ${mix(0)})`
}

/** A five-point star for the starry eyes. */
function star(cx: number, cy: number, r: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r
    return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`
  }).join(' ')
}

/** A lens: wide, square on top, rounder at the bottom outer corner. */
const lens = (x: number) => `M${x + 4} 106H${x + 34}Q${x + 38} 106 ${x + 38} 110V117Q${x + 38} 128 ${x + 27} 128H${x + 14}Q${x} 128 ${x} 114V110Q${x} 106 ${x + 4} 106Z`

/**
 * Baobao, the steamed-bun mascot, flat style, in a 200×200 box: the same drawing as the iOS app. Pure: the caller
 * animates it through `mood`, `pose` and `blink`.
 */
type Props = { mood?: Mood; pose?: Pose; blink?: boolean; className?: string; style?: React.CSSProperties }

/** The picked mascot (Settings › Appearance), or `only` this one: Baobao in SVG, the others drawn in a canvas as on iOS. */
export function Baobao({ only, ...props }: Props & { only?: MascotName }) {
  const picked = useSettings((s) => s.mascot)
  const look = only ?? picked
  return look === 'baobao' ? <Bun {...props} /> : <MascotCanvas look={look} {...props} />
}

function MascotCanvas({ look, mood = 'idle', pose = {}, blink = false, className = '', style }: Props & { look: MascotName }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { armL, armR, top, glassesY, warmth } = pose
  useLayoutEffect(() => {
    const draw = () => ref.current && paintMascot(fit(ref.current, 240, 240).translate(20, 20), look, mood, blink, { armL, armR, top, glassesY, warmth })
    draw()
    const ro = new ResizeObserver(draw)
    if (ref.current) ro.observe(ref.current)
    return () => ro.disconnect()
  }, [look, mood, blink, armL, armR, top, glassesY, warmth])
  // Drawn a little past its box, as the SVG's overflow is visible: a raised arm or a tail stays whole.
  // `relative` only when the caller does not place it: with both, `relative` won and the mascot pushed its neighbours.
  return <span aria-hidden="true" className={`${/(^|\s)(absolute|fixed)(\s|$)/.test(className) ? '' : 'relative'} inline-block ${className}`} style={style}>
    <canvas ref={ref} className="absolute -inset-[10%] size-[120%]" />
  </span>
}

function Bun({ mood = 'idle', pose = {}, blink = false, className = '', style }: Props) {
  const id = useId().replace(/:/g, '')
  const { armL = 0, armR = 0, top = 1, glassesY = 0, warmth: w = 0 } = pose
  const openMouth = <>
    <path d={MOUTH} fill={MOUTH_FILL} />
    <ellipse cx="100" cy="141" rx="9" ry="7" fill={TONGUE} clipPath={`url(#${id}-mouth)`} />
  </>
  const line = { fill: 'none', stroke: INK, strokeLinecap: 'round' as const }
  return <svg viewBox="0 0 200 200" aria-hidden="true" className={`overflow-visible ${className}`} style={style}>
    <defs>
      <clipPath id={`${id}-bun`}><path d={BUN} /></clipPath>
      <clipPath id={`${id}-mouth`}><path d={MOUTH} /></clipPath>
      {[58, 104].map((x) => <clipPath key={x} id={`${id}-lens${x}`}><path d={lens(x)} /></clipPath>)}
    </defs>
    <ellipse cx="100" cy="167" rx="56" ry="7" fill="#000" opacity="0.1" />
    {/* The dough in its shade, then the lit dough shifted up-left: the shade is the crescent left on the right and bottom. */}
    <g clipPath={`url(#${id}-bun)`}>
      <path d={BUN} fill={warm(0xf2d3a9, 0xf2b066, w)} />
      <path d={BUN} transform="translate(-13 -8)" fill={warm(0xfdedd6, 0xfdc681, w)} />
    </g>
    {/* Each arm swings from its shoulder; raised, it turns up and out. */}
    {[-1, 1].map((side) => <ellipse key={side} cx="0" cy="0" rx="12" ry="15" fill={warm(0xfbe1bf, 0xfbbc73, w)}
      transform={`translate(${100 + side * 58} 124) rotate(${(-side * (side < 0 ? armL : armR) * 180) / Math.PI}) translate(${side * 10} 12) rotate(${side * 18})`} />)}
    {/* The pleated top: five rounded petals fanning out from the knot, stretching from its base. */}
    <g transform={`translate(100 62) scale(1 ${top}) translate(-100 -62)`}>
      {[-76, -38, 0, 38, 76].map((turn) => <rect key={turn} x="-7.5" y="2" width="15" height="34" rx="7.5" fill={warm(0xf0c68b, 0xf0a554, w)}
        transform={`translate(100 58) rotate(${turn})`} />)}
      <ellipse cx="100" cy="56.5" rx="12" ry="10.5" fill={warm(0xe2a961, 0xe28d3b, w)} />
    </g>
    <ellipse cx="64" cy="133.5" rx="11" ry="6.5" fill={CHEEK} />
    <ellipse cx="136" cy="133.5" rx="11" ry="6.5" fill={CHEEK} />
    {mood === 'idle' && <>
      {/* Blink by flattening the eyes themselves (ry): a transform origin could slip and the eyes jump. */}
      {[78, 122].map((cx) => <motion.ellipse key={cx} cx={cx} cy="117" rx="6" initial={false} animate={{ ry: blink ? 1 : 7.5 }} transition={{ duration: 0.07 }} fill={INK} />)}
      {openMouth}
    </>}
    {mood === 'happy' && <><path d="M70 121Q77 111 84 121M116 121Q123 111 130 121" {...line} strokeWidth="5" />{openMouth}</>}
    {mood === 'sad' && <>
      <circle cx="78" cy="121" r="6" fill={INK} /><circle cx="122" cy="121" r="6" fill={INK} />
      <path d="M67 106L85 100M115 100L133 106" {...line} strokeWidth="4" />
      <path d="M90 139Q100 129 110 139" {...line} strokeWidth="4" />
      <path d="M86 124Q81 132 86 136Q91 132 86 124Z" fill={DROP} />
    </>}
    {mood === 'thinking' && <>
      <path d="M70 119H86M114 119H130" {...line} strokeWidth="5" />
      <path d="M91 133Q95.5 129 100 133Q104.5 137 109 133" {...line} strokeWidth="4" strokeLinejoin="round" />
      <path d="M150 78Q144 88 150 92Q156 88 150 78Z" fill={DROP} />
    </>}
    {mood === 'starry' && <><polygon points={star(78, 117, 11)} fill={STAR} /><polygon points={star(122, 117, 11)} fill={STAR} />{openMouth}</>}
    {mood === 'cool' && <>
      {/* Sunglasses: two wide lenses on a bridge, each with a white glint. */}
      <g transform={`translate(0 ${glassesY})`}>
        <path d="M56 110H144" stroke={INK} strokeWidth="5" />
        {[58, 104].map((x) => <g key={x}>
          <path d={lens(x)} fill={INK} />
          <polygon points={`${x + 10},106 ${x + 18},106 ${x + 8},128 ${x},128`} fill="#fff" opacity="0.85" clipPath={`url(#${id}-lens${x})`} />
        </g>)}
      </g>
      {openMouth}
    </>}
  </svg>
}
