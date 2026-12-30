import { playSfx } from '@/lib/sfx'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Mark } from '@/components/ui/GlyphIcons'
import { io, out, track, type Ease, type Key } from '@/lib/keyframes'
import { useClock } from '@/lib/useClock'
import { dateKey, studyDay } from '@/lib/progress'
import { Baobao, type Pose } from './Baobao'

const ORANGE = '#ff9600', CREAM = '#ffefc2'
const fall: Ease = [0.5, 0, 0.9, 0.6], rise: Ease = [0.2, 0.5, 0.5, 1]
/** When, after the leap starts, Baobao reaches the top and catches fire. */
const APEX = 0.55
/** Celebrate runs 122 frames; Burning then loops every 42. */
const CELEBRATE = 122, BURNING = 42
const EMBERS: [number, number, number, string][] = [
  [-112, -30, 7, '#ffe14a'], [-78, -92, 5, '#fff3a6'], [-12, -120, 6, '#ffe14a'],
  [58, -104, 4.5, '#ffffff'], [108, -50, 6.5, '#ffd23a'], [118, 20, 5, '#fff3a6']]
const SPARK_X = [-40, 10, 50], SPARK_R = [4, 5, 3.5]
/** A round-bottomed flame with three tongues licking up and to the right, in a 1×1 box. */
const FLAME = 'M0.5 1C0.2 1 0.02 0.84 0.04 0.6C0.05 0.45 0.1 0.34 0.2 0.26C0.24 0.32 0.3 0.33 0.34 0.3C0.34 0.18 0.4 0.1 0.48 0.04C0.52 0.12 0.57 0.2 0.62 0.22C0.68 0.12 0.76 0.04 0.84 0C0.84 0.12 0.8 0.24 0.86 0.36C0.92 0.42 0.97 0.5 0.96 0.6C0.96 0.86 0.78 1 0.5 1Z'

/** Where everything is at one frame (60 fps) of the flame moment: the iOS app's keys (design/rive/streak). */
function pose(f: number) {
  const c = Math.min(f, CELEBRATE - 1)
  const k = (keys: Key[]) => track(c, keys)
  const p = {
    sy: k([[0, 1, io], [20, 1.03, io], [42, 1, [0.5, 0, 0.7, 1]], [51, 0.74, out], [58, 1.14, io], [75, 1, 'linear'], [84, 1, fall], [99, 1.1, out], [104, 0.78, io], [112, 1.06, io], [121, 1, 'linear']]),
    sx: k([[0, 1, io], [20, 0.985, io], [42, 1, [0.5, 0, 0.7, 1]], [51, 1.18, out], [58, 0.88, io], [75, 1, 'linear'], [84, 1, fall], [99, 0.92, out], [104, 1.2, io], [112, 0.96, io], [121, 1, 'linear']]),
    leap: k([[51, 480, [0.15, 0.7, 0.35, 1]], [75, 310, io], [84, 304, [0.55, 0, 0.95, 0.5]], [101, 480, 'linear']]),
    spin: k([[51, 0, [0.45, 0, 0.25, 1]], [84, 2 * Math.PI, 'linear']]),
    shadow: k([[51, 1.1, out], [75, 0.45, 'linear'], [84, 0.45, [0.55, 0, 0.95, 0.5]], [101, 1.15, 'linear']]),
    shadowOpacity: k([[51, 1, 'linear'], [75, 0.4, 'linear'], [84, 0.4, 'linear'], [101, 1, 'linear']]),
    lit: c >= 75,
    flash: k([[75, 0.3, [0.1, 0.8, 0.3, 1]], [100, 1.7, 'linear']]),
    flashOpacity: c >= 75 ? k([[75, 0.95, [0.2, 0.6, 0.4, 1]], [100, 0, 'linear']]) : 0,
    flameX: k([[75, 0.1, [0.2, 0.9, 0.4, 1]], [83, 1.18, io], [92, 0.95, io], [100, 1, 'linear']]),
    flameY: k([[75, 0.1, [0.2, 0.9, 0.4, 1]], [83, 1.22, io], [92, 0.94, io], [100, 1, 'linear']]),
    outerX: 1, outerY: 1, outerTurn: 0, innerX: 1, innerY: 1, innerTurn: 0,
    embers: c >= 75 ? k([[75, 1, 'linear'], [98, 1, 'linear'], [118, 0, 'linear']]) : 0,
    burst: k([[75, 0, [0, 0.6, 0.3, 1]], [112, 1, 'linear']]),
    sparks: [[-150, 0], [-150, 0], [-150, 0]] as [number, number][],
  }
  const arm = k([[42, 0, io], [51, -0.35, out], [62, 1.5, io], [88, 1.1, io], [103, -0.2, out], [113, 0.7, io], [121, 0.3, 'linear']])
  const baobao: Pose = {
    armL: arm, armR: arm,
    top: k([[44, 1, io], [53, 1.25, io], [61, 0.7, io], [72, 1.08, io], [80, 1, 'linear'], [102, 1, io], [107, 0.72, io], [114, 1.12, io], [121, 1, 'linear']]),
    glassesY: k([[75, -45, [0.3, 1.5, 0.6, 1]], [87, 0, 'linear']]),
    warmth: k([[75, 0, 'linear'], [86, 1, 'linear']]),
  }
  if (f >= CELEBRATE) {
    const g = (f - CELEBRATE) % BURNING
    const b = (keys: Key[]) => track(g, keys)
    p.outerY = b([[0, 1, io], [14, 1.07, io], [28, 0.96, io], [42, 1, 'linear']])
    p.outerX = b([[0, 1, io], [14, 0.96, io], [28, 1.03, io], [42, 1, 'linear']])
    p.outerTurn = b([[0, 0, io], [11, 0.05, io], [26, -0.04, io], [42, 0, 'linear']])
    p.innerY = b([[0, 1, io], [10, 0.92, io], [25, 1.08, io], [42, 1, 'linear']])
    p.innerX = b([[0, 1, io], [10, 1.05, io], [25, 0.95, io], [42, 1, 'linear']])
    p.innerTurn = b([[0, 0, io], [16, -0.06, io], [31, 0.05, io], [42, 0, 'linear']])
    baobao.armL = baobao.armR = b([[0, 0.3, io], [21, 0.65, io], [42, 0.3, 'linear']])
    p.sy = b([[0, 1, io], [21, 1.03, io], [42, 1, 'linear']])
    p.sparks = [
      [b([[0, -140, rise], [30, -222, 'linear']]), b([[0, 0, 'linear'], [6, 1, 'linear'], [30, 0, 'linear']])],
      [b([[12, -150, rise], [41, -232, 'linear']]), b([[12, 0, 'linear'], [18, 1, 'linear'], [41, 0, 'linear']])],
      [b([[22, -130, rise], [42, -190, 'linear']]), b([[22, 0, 'linear'], [27, 1, 'linear'], [42, 0, 'linear']])]]
  }
  return { ...p, baobao }
}

/**
 * Baobao's streak moment (iOS FlameBaobao): stands, crouches, leaps and spins with its arms flung up, catches fire at
 * the top (a flash, the flame bursts, sunglasses drop on, embers fly, it warms to orange), lands and burns on a loop.
 * A 270×230 box; the leap rises 250 above it.
 */
function FlameBaobao({ still, start }: { still: boolean; start: number }) {
  const t = useClock(!still)
  const p = pose(still ? 121 : Math.max(0, t - start) * 60)
  const flame = (w: number, h: number, sx: number, sy: number, turn: number, fill: string, bottom: number) =>
    <svg viewBox="0 0 1 1" preserveAspectRatio="none" width={w} height={h} className="absolute left-1/2 overflow-visible"
      style={{ bottom, marginLeft: -w / 2, transformOrigin: '50% 100%', transform: `rotate(${turn}rad) scale(${sx}, ${sy})` }}><path d={FLAME} fill={fill} /></svg>
  return <div aria-hidden="true" className="relative mx-auto h-[230px] w-[270px]">
    <span className="absolute h-[11px] w-[84px] rounded-[50%] bg-black/12" style={{ left: 135 - 42, top: 443 - 250 - 5.5, opacity: p.shadowOpacity, transform: `scaleX(${p.shadow})` }} />
    <div className="absolute h-[230px] w-[210px]" style={{ left: 30, top: p.leap - 250 - 230, transformOrigin: '50% 100%', transform: `scale(${p.sx}, ${p.sy})` }}>
      <div className="absolute inset-0" style={{ transform: `rotate(${p.spin}rad)` }}>
        <span className="absolute size-[200px] rounded-full bg-white" style={{ left: 5, top: 15, opacity: p.flashOpacity, transform: `scale(${p.flash})` }} />
        <div className="absolute inset-0" style={{ opacity: p.lit ? 1 : 0, transformOrigin: '50% 100%', transform: `scale(${p.flameX}, ${p.flameY})` }}>
          {flame(210, 230, p.outerX, p.outerY, p.outerTurn, '#ffe14a', 0)}
          {flame(151.2, 165.6, p.innerX, p.innerY, p.innerTurn, '#fff3a6', 6)}
        </div>
        <div className="absolute size-[150px]" style={{ left: 30, top: 68 }}><Baobao mood={p.lit ? 'cool' : 'happy'} pose={p.baobao} className="size-full" /></div>
        <div className="absolute" style={{ left: 105, top: 125, opacity: p.embers }}>
          {EMBERS.map(([x, y, r, color], i) => <span key={i} className="absolute rounded-[50%]" style={{ background: color, width: r * 2, height: r * 2.5, transform: `translate(-50%, -50%) translate(${x * p.burst}px, ${y * p.burst}px)` }} />)}
        </div>
        {p.sparks.map(([y, opacity], i) => <span key={i} className="absolute rounded-[50%] bg-[#fff3a6]"
          style={{ width: SPARK_R[i] * 2, height: SPARK_R[i] * 2.6, left: 105 + SPARK_X[i], top: 230 + y, opacity, transform: 'translate(-50%, -50%)' }} />)}
      </div>
    </div>
  </div>
}

/** This week, Monday to Sunday: pale ticks for days studied, today's in white (stamping in), days to come dark orange. */
function WeekRow({ studied, tickToday }: { studied: Set<string>; tickToday: boolean }) {
  const today = studyDay()
  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7))
  const dates = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d })
  const todayKey = dateKey(today)
  return <div aria-hidden="true" className="mx-auto flex w-full max-w-md">
    {dates.map((d) => {
      const key = dateKey(d), isToday = key === todayKey
      const ticked = isToday ? tickToday : studied.has(key)
      return <div key={key} className="flex flex-1 flex-col items-center gap-2.5">
        <span className="font-display text-[15px] font-extrabold" style={{ color: isToday ? '#fff' : '#ffe3a3' }}>{d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2)}</span>
        <span className="relative grid size-[38px] place-items-center rounded-full bg-[#d97706]/75">
          <AnimatePresence>{ticked && <motion.span key="tick" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
            className="absolute inset-0 grid place-items-center rounded-full" style={{ background: isToday ? '#fff' : '#ffd46b' }}>
            <Mark name="tick" className="size-4 text-[#f59e0b]" />
          </motion.span>}</AnimatePresence>
        </span>
      </div>
    })}
  </div>
}

/**
 * Shown once a day, when today's first minute lights the streak (iOS StreakCelebration): Baobao bursts into flame;
 * yesterday's count rolls up to today's while today's circle stamps white; then Continue comes up.
 */
export function StreakCelebration({ streak, days, close }: { streak: number; days: { date: string; seconds: number }[]; close: () => void }) {
  const reduce = !!useReducedMotion()
  const [step, setStep] = useState(reduce ? 4 : 0)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (reduce) return
    // Baobao stands 0.7 s with yesterday's count; leaps, catching fire at the top; lands; the count rolls and today stamps.
    const at = [[2, 0.7 + APEX], [3, 0.7 + APEX + 0.75], [4, 0.7 + APEX + 0.75 + 0.6]]
    const ids = at.map(([s, sec]) => setTimeout(() => { setStep(s); if (s === 3) void playSfx('goal') }, sec * 1000))
    return () => ids.forEach(clearTimeout)
  }, [reduce])
  useEffect(() => { if (step >= 4) button.current?.focus() }, [step])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [close])
  const studied = new Set(days.filter((d) => d.seconds >= 60).map((d) => d.date))
  const shown = step >= 3 ? streak : Math.max(streak - 1, 0)
  return <motion.div role="dialog" aria-modal="true" aria-label={`${streak}-day streak`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    className="fixed inset-0 z-[90] flex flex-col items-center px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]" style={{ background: ORANGE }}>
    <div className="flex w-full max-w-md flex-1 flex-col items-center justify-center">
      <FlameBaobao still={reduce} start={0.7} />
      <motion.span key={shown} initial={{ scale: step >= 3 ? 1.15 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', duration: 0.4, bounce: 0.5 }}
        className="mt-1 bg-[linear-gradient(#fff8d6,#ffd75e)] bg-clip-text font-display text-[8.25rem] leading-none font-black text-transparent tabular-nums">{shown}</motion.span>
      <span className="-mt-1 font-display text-[1.875rem] font-extrabold" style={{ color: CREAM }}>day streak</span>
      <div className="mt-10 w-full"><WeekRow studied={studied} tickToday={step >= 3} /></div>
    </div>
    <button ref={button} type="button" onClick={close} style={{ color: ORANGE, opacity: step >= 4 ? 1 : 0 }}
      className="min-h-[50px] w-full max-w-md cursor-pointer rounded-2xl bg-white font-display text-base font-extrabold tracking-wide shadow-[0_4px_0_#e5e5e5] transition-[opacity,transform] duration-300 active:translate-y-1 active:shadow-none">CONTINUE</button>
  </motion.div>
}
