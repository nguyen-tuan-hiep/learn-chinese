/*
 * The other mascots' openings, ported from the iOS SplashView.swift (Baobao's steamer stays in Splash.tsx). Each act draws
 * its props on one canvas, back to front, at keyed frame `f` (60 fps), and calls `s.hero` where the mascot goes in the
 * stack; the splash places the mascot, flies it to the top bar from `leave` and fades it all out.
 */
import { ellipse, rect, type G, type Pt } from '@/lib/gfx'
import { io, out, track, type Ease, type Key } from '@/lib/keyframes'
import type { MascotName } from '@/store/settings'
import type { Mood, Pose } from './Baobao'
import type { PixelEyes } from './mascots'
import { tailAngle, tails, TAIL_ORDER } from './mascots'
import { fallen } from '@/components/events/flat'
import { pixelCells } from '@/components/events/pixels'

/** Where the mascot is, about its resting place, as `arrive` takes it on iOS. `paint` draws in its place (about its middle). */
export interface Hero {
  from?: Pt; turn?: number; sx?: number; sy?: number; alpha?: number
  mood?: Mood; pose?: Pose; blink?: boolean; eyes?: PixelEyes; waving?: boolean; tails?: boolean
  paint?: (g: G) => void
}
export interface Stage { g: G; f: number; c: Pt; rest: Pt; box: number; dark: boolean; hero: (h: Hero) => void }

const fall: Ease = [0.5, 0, 0.9, 0.5], L = 'linear' as const
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const k = (f: number, keys: Key[]) => track(f, keys)
/** The last of `list` whose frame has come, else `none`. */
const latest = <T,>(f: number, list: (T & { at: number })[], none: T): T => list.filter((e) => e.at <= f).at(-1) ?? none
type Flat = { mood: Mood; arm: number; top: number; blink: boolean }
type Px = { eyes: PixelEyes; waving: boolean }
/** A copy of `g` moved to (x, y): pictures are drawn about their anchor from there. */
const at = (g: G, x: number, y: number) => g.copy().translate(x, y)
const affine = (g: G, a: number, b: number, c: number, d: number) => { g.m.multiplySelf(new DOMMatrix([a, b, c, d, 0, 0])); return g }
const gradient = (g: G, r: number, stops: [number, string][]) => {
  const grad = g.c.createRadialGradient(0, 0, 0, 0, 0, r)
  for (const [o, col] of stops) grad.addColorStop(o, col)
  return grad as unknown as string
}

/** The icon's four-point sparkle, `r` from its middle. */
function sparkle(r: number) {
  const p = new Path2D(), q = 0.18 * r
  p.moveTo(0, -r); p.quadraticCurveTo(q, -q, r, 0); p.quadraticCurveTo(q, q, 0, r); p.quadraticCurveTo(-q, q, -r, 0); p.quadraticCurveTo(-q, -q, 0, -r)
  return p
}
/** Sparkles as the mascot lands and cheers. */
function sparkles(s: Stage, start: number) {
  for (const [late, x, y, size] of [[0, -80, -24, 20], [2, 84, -44, 24], [6, -60, -92, 15], [8, 64, -104, 17], [12, 4, -132, 13]]) {
    const p = clamp((s.f - start - late) / 18)
    if (p <= 0 || p >= 1) continue
    const sc = track(p, [[0, 0, out], [0.35, 1.15, io], [1, 0, L]])
    at(s.g, s.rest.x + x, s.rest.y + y).rotate(0.8 * p).scale(sc).fill(sparkle(size / 2), 0xffc800)
  }
}
/** The shadow on the ground at `y`. */
function shadow(s: Stage, width: number, y: number, x: number, wide: number, alpha: number) {
  if (alpha <= 0) return
  at(s.g, s.c.x + x, y).scale(Math.max(0.001, wide), 1).fill(ellipse(-width / 2, -7, width, 14), s.dark ? 'rgb(0 0 0 / 0.3)' : 'rgb(0 0 0 / 0.08)', Math.min(1, alpha))
}

// MARK: Huhu: tall grass grows up; a tiger peeps over it, wiggles and pounces out over the top; the grass parts and lies down.
function prowl(s: Stage) {
  const { f, rest } = s, ground = rest.y + 51, leapt = 40, landed = 62
  shadow(s, 100, ground + 3, 0, 1 - k(f, [[leapt, 0, out], [51, 0.45, fall], [landed, 0, L]]), k(f, [[leapt, 0, L], [48, 1, L], [86, 1, L], [94, 0, L]]))
  const y = k(f, [[10, 0, out], [18, -36, io], [32, -36, io], [leapt, -8, out], [51, -150, fall], [landed, 0, L]])
  const wiggle = f > 24 && f < leapt ? Math.sin((f - 24) * 1.15) * 5 * Math.sin((Math.PI * (f - 24)) / (leapt - 24)) : 0
  const sy = k(f, [[10, 0.7, out], [18, 1.04, io], [23, 1, L], [32, 1, io], [leapt, 0.72, out], [45, 1.2, io], [53, 1, fall], [landed - 1, 1.12, out], [landed + 3, 0.78, io], [landed + 10, 1.07, io], [landed + 16, 1, L]])
  const film = latest<Flat>(f, [
    { at: 26, mood: 'idle', arm: 0.4, top: 0.7, blink: true }, { at: 29, mood: 'idle', arm: 0.4, top: 1, blink: false },
    { at: leapt + 1, mood: 'happy', arm: 1.5, top: 1.2, blink: false }, { at: 52, mood: 'happy', arm: 2, top: 1, blink: false },
    { at: landed + 1, mood: 'happy', arm: 0.2, top: 0.8, blink: false }, { at: landed + 6, mood: 'happy', arm: 1.7, top: 1.1, blink: false },
    { at: landed + 11, mood: 'happy', arm: 1.3, top: 1, blink: false }, { at: landed + 16, mood: 'happy', arm: 1.7, top: 1.05, blink: false }],
  { mood: 'idle', arm: 0, top: 1, blink: false })
  s.hero({ from: { x: wiggle, y }, turn: k(f, [[leapt, 0, out], [47, -0.16, io], [56, 0.1, io], [landed, 0, L]]), sx: 2 - sy, sy, alpha: f < 9 ? 0 : 1,
    mood: film.mood, blink: film.blink, pose: { armL: film.arm, armR: film.arm, top: film.top } })

  // The grass, in two halves that lean away from each other as it goes through, their feet still on the ground.
  for (const side of [-1, 1]) {
    const grown = k(f, [[0, 0, out], [10, 1.08, io], [15, 1, L], [leapt, 1, out], [46, 0.8, fall], [58, 0, L]])
    if (grown <= 0.01) continue
    const lean = Math.sin(f * 0.55 + side) * (f < leapt ? 0.05 : 0) + k(f, [[leapt - 1, 0, out], [47, 0.8, L]])
    const g = affine(at(s.g, s.c.x + side * 100, ground + 8), 1, 0, -lean * side, 1).scale(-side, grown).translate(-30, -120)
    for (let row = 0; row < 3; row++) for (let i = 0; i < 12; i++) {
      const x = 8 + i * 10.6 + row * 4, high = [108, 88, 66][row] * (0.62 + 0.38 * (1 - i / 12)) + ((i * 7 + row * 5) % 5) * 3
      const bend = ((i * 5 + row * 3) % 7) * 3 - 14
      g.fill(`M${x - 10} 120Q${x - 7} ${120 - high * 0.55} ${x + bend} ${120 - high}Q${x + 9} ${120 - high * 0.45} ${x + 10} 120Z`, [0x3d8443, 0x5aa84e, 0x7cc46a][row])
    }
  }
  // Torn blades fly up with it.
  for (let i = 0; i < 12; i++) {
    const p = clamp((f - leapt) / 36)
    if (p <= 0) continue
    const a = (i / 11) * 2 - 1, high = 120 + ((i * 37) % 60)
    fallen(at(s.g, rest.x + a * (50 + 90 * p), ground - 50 - high * Math.sin(Math.PI * Math.min(1, p * 1.15)) + 40 * p).rotate(a * 3 + p * 7 * (i % 2 === 0 ? 1 : -1)).scale(0.72).opacity(p > 0.7 ? (1 - p) / 0.3 : 1), 0x5aa84e)
  }
  sparkles(s, landed + 5)
}

// MARK: Fengfeng: an ember bursts into flame; the phoenix rises out of the fire, beats its wings and comes down, as sparks go up and feathers fall.
const FLAME = 'M0 0C-44 0 -56 -40 -36 -70C-32 -58 -26 -54 -20 -56C-28 -92 -8 -118 8 -140C6 -112 20 -104 26 -82C32 -86 34 -92 34 -98C54 -66 52 0 0 0Z'
function rebirth(s: Stage) {
  const { f, rest } = s, ground = rest.y + 51, lit = 16, risen = 46, landed = 64
  shadow(s, 104, ground + 3, 0, 0.6 + 0.4 * k(f, [[risen, 0, fall], [landed, 1, L]]), k(f, [[0, 0, L], [8, 1, L], [86, 1, L], [94, 0, L]]))
  const burn = (w: number, h: number, x: number, start: number, end: number, seed: number) => {
    const grown = k(f, [[start, 0, out], [start + 12, 1.12, io], [start + 18, 1, L], [end, 1, io], [end + 14, 0, L]])
    if (grown <= 0.01) return
    const g = affine(at(s.g, rest.x + x, ground + 4), grown * (1 + 0.06 * Math.sin(f * 0.9 + seed)), 0, 0.1 * Math.sin(f * 0.55 + seed), grown * (1 + 0.1 * Math.sin(f * 1.1 + seed * 2))).scale(w / 100, h / 140)
    for (const [kk, col] of [[1, 0xf0432f], [0.72, 0xff8a2a], [0.44, 0xffd34d]]) g.copy().scale(kk).fill(FLAME, col)
  }
  burn(96, 150, -34, lit + 3, 44, 1); burn(96, 160, 34, lit + 5, 46, 3); burn(120, 200, 0, lit, 42, 5)

  const grown = k(f, [[26, 0.2, out], [risen, 1, L]])
  const sy = k(f, [[26, 1.3, io], [risen, 1, L], [landed - 1, 1.08, out], [landed + 3, 0.8, io], [landed + 9, 1.06, io], [landed + 15, 1, L]])
  const film = latest<Flat>(f, [
    { at: 36, mood: 'idle', blink: true, arm: 1.2, top: 1.2 }, { at: 42, mood: 'happy', blink: false, arm: 2.2, top: 1.25 },
    { at: 47, mood: 'happy', blink: false, arm: 0.9, top: 0.95 }, { at: 51, mood: 'happy', blink: false, arm: 2.2, top: 1.2 },
    { at: 55, mood: 'happy', blink: false, arm: 0.9, top: 0.95 }, { at: 59, mood: 'happy', blink: false, arm: 2, top: 1.2 },
    { at: landed + 1, mood: 'idle', blink: true, arm: 0.2, top: 0.8 }, { at: landed + 6, mood: 'happy', blink: false, arm: 1.7, top: 1.15 },
    { at: landed + 13, mood: 'happy', blink: false, arm: 0.9, top: 1 }],
  { mood: 'idle', blink: true, arm: 0, top: 1 })
  s.hero({ from: { x: 0, y: k(f, [[26, 20, out], [risen, -84, io], [52, -74, io], [56, -80, fall], [landed, 0, L]]) }, sx: grown * (2 - sy), sy: grown * sy,
    alpha: k(f, [[26, 0, L], [31, 1, L]]), mood: film.mood, blink: film.blink, pose: { armL: film.arm, armR: film.arm, top: film.top } })

  // The fire in front of it, and the ash with its ember.
  burn(64, 84, -26, lit + 6, 48, 2); burn(64, 78, 28, lit + 7, 47, 4)
  const ash = k(f, [[0, 0, out], [8, 1.1, io], [12, 1, L], [56, 1, io], [landed, 0, L]])
  if (ash > 0.01) {
    const g = at(s.g, rest.x, ground - 12 * ash).scale(ash).translate(-70, -24)
    for (const [x, y, rx, ry, col] of [[70, 34, 62, 13, 0x6d6670], [52, 26, 32, 14, 0x857d88], [86, 24, 32, 16, 0x7a727d], [70, 18, 24, 13, 0x9a929c]]) g.oval(x, y, rx, ry, col)
  }
  const ember = k(f, [[6, 0, out], [10, 0.8, io], [13, 0.5, io], [lit + 1, 1.5, L], [lit + 6, 0, L]])
  if (ember > 0.01) { const g = at(s.g, rest.x, ground - 26).scale(ember); g.dot(0, 0, 18, 0xc93434); g.dot(0, 0, 12, 0xff8a2a); g.dot(0, 0, 6, 0xffe27a) }

  // Sparks up, then feathers down.
  for (let i = 0; i < 18; i++) {
    const p = clamp((f - lit - 2 - ((i * 7) % 30)) / 30), a = ((i * 53) % 100) / 50 - 1
    if (p <= 0 || p >= 1) continue
    at(s.g, rest.x + a * (40 + 60 * p) + Math.sin(p * 8 + i) * 8, ground - 40 - 230 * p).scale(1.2 - p).opacity(Math.min(1, (1 - p) * 3)).dot(0, 0, 3, [0xffd34d, 0xff8a2a, 0xf4573f][i % 3])
  }
  for (let i = 0; i < 10; i++) {
    const p = clamp((f - risen - ((i * 3) % 8)) / 44), a = (i + 0.5) / 5 - 1
    if (p <= 0 || p >= 1) continue
    const g = at(s.g, rest.x + a * (50 + 90 * p) + Math.sin(p * 9 + i) * 12, rest.y - 90 - 40 * Math.sin(Math.PI * Math.min(1, p * 2.5)) + 170 * p * p)
      .rotate(Math.sin(p * 8 + i) * 0.9).scale(0.75).translate(-16, -12).opacity(Math.min(1, (1 - p) * 4))
    g.shape('M2 20Q4 4 30 2Q28 20 10 20Z', i % 2 ? 0xf4573f : 0xffbf33); g.line('M2 21L22 8', 0xfff0d6, 1.5)
  }
  sparkles(s, landed + 4)
}

// MARK: Miaomiao: a great gold coin drops in spinning; as it spins its fastest it turns out to be the cat, which beckons as small coins rain down.
function coin(g: G, side: number, written: boolean) {
  const c = g.copy().scale(side / 100).translate(-50, -50)
  c.dot(50, 50, 50, 0xc98410); c.dot(50, 50, 46, 0xffc83d); c.stroke(ellipse(10, 10, 80, 80), 0xe0a100, 3)
  c.box(36, 36, 28, 28, 4, 0xc98410); c.box(40, 40, 20, 20, 2, 0x8a5a12)
  if (written) for (const [t, x, y] of [['招', 50, 23], ['财', 50, 77], ['进', 77, 50], ['宝', 23, 50]] as const) c.text(t, x, y, '900 19px "Noto Sans SC", sans-serif', 0x8a5a12)
}
function fortune(s: Stage) {
  const { f, rest } = s, ground = rest.y + 51, met = 46, turns = 7 * Math.PI
  shadow(s, 104, ground + 3, 0, 1, k(f, [[4, 0, L], [14, 1, L], [86, 1, L], [94, 0, L]]))
  const spin = k(f, [[0, 0, L], [12, 0.14, [0.45, 0, 0.8, 0.7]], [met, 0.79, [0.2, 0.4, 0.4, 1]], [64, 1, L]]) * turns
  const a = Math.cos(spin)
  if (f < met || (a > 0 && f < 63)) {
    const y = k(f, [[0, -rest.y - 80, fall], [12, 0, out], [20, -44, fall], [28, 0, out], [32, -10, fall], [36, 0, L]])
    coin(at(s.g, rest.x, ground - 59 + y).scale(Math.max(0.05, Math.abs(a)), 1), 118, true)
  }
  const b = Math.cos(spin - turns), sy = k(f, [[62, 1, out], [66, 0.86, io], [72, 1.07, io], [79, 1, L]])
  // Its paw goes up and down, as the shop's does.
  const i = Math.floor((f - met - 2) / 4), paw = f >= met + 2 && f <= 92 ? [1.5, 2, 2.2, 2][i % 4] : 0.4
  s.hero({ sx: Math.max(0.05, Math.abs(b)) * (2 - sy), sy, alpha: f >= met && (b > 0 || f > 63) ? 1 : 0, mood: 'happy', pose: { armL: 0.15, armR: paw, top: 1 + 0.05 * Math.sin(f) } })
  for (let n = 0; n < 16; n++) {
    const p = clamp((f - met - 4 - ((n * 5) % 9)) / 34), x = (n + 0.5) / 8 - 1, top = 90 + ((n * 41) % 70)
    if (p <= 0) continue
    coin(at(s.g, rest.x + x * (40 + 120 * p), rest.y - top * 4 * p * (1 - p) + 130 * p * p).rotate(x * 2 * p).scale(Math.max(0.12, Math.abs(Math.cos(p * 13 + n))), 1).opacity(Math.min(1, (1 - p) * 4)), 24, false)
  }
  sparkles(s, 62)
}

// MARK: Xiangxiang: a puddle bubbles, and a jet of water throws the elephant up; it rides there, swaying, till the jet gives out, and lands with a splash.
function fountain(s: Stage) {
  const { f, rest, c } = s, ground = rest.y + s.box * 0.3, burst = 14, end = 50, landed = 63, high = 170, cell = 8
  const jet = (t: number) => k(t, [[burst, 0, out], [28, 1.06, io], [34, 1, L], [end, 1, fall], [landed, 0, L]]) + (t > 28 && t < end ? Math.sin(t * 0.6) * 0.03 : 0)
  const water = (g: G, rows: number, cols: number, col: (x: number, y: number) => number | null) => {
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const n = col(x, y); if (n !== null) g.fill(rect(x * cell, y * cell, cell + 0.3, cell + 0.3), n) }
  }
  const puddle = k(f, [[0, 0, L], [4, 1, L], [86, 1, L], [94, 0, L]])
  if (puddle > 0) water(at(s.g, c.x, ground + 4).scale(k(f, [[0, 0.1, out], [10, 0.7, io], [burst + 6, 0.85, L], [landed - 1, 0.85, out], [landed + 5, 1.1, io], [landed + 12, 1, L]]), 1).translate(-88, -8).opacity(puddle), 2, 22,
    (x, y) => y === 0 ? (x >= 3 && x < 19 ? (x % 7 === 4 ? 0xe6f4ff : 0x9ad8ff) : null) : 0x6cc0f7)
  const kk = jet(f)
  if (kk > 0.01) water(at(s.g, c.x, ground + 2).scale(1 + 0.06 * Math.sin(f * 0.9), kk).translate(-28, -176), 22, 7,
    (x, y) => x === 0 || x === 6 ? 0x6cc0f7 : (x * 5 + y * 3) % 11 < 2 ? 0xffffff : (x * 3 + y) % 5 < 2 ? 0xc4e8ff : 0x9ad8ff)

  const grown = k(f, [[burst, 0.2, out], [24, 1, L]])
  const sway = k(f, [[26, 0, L], [32, 1, L], [end, 1, L], [landed - 3, 0, L]]) * Math.sin((f - 26) * 0.32)
  const sy = k(f, [[burst, 1.2, io], [30, 1, L], [end, 1, io], [landed - 1, 1.12, out], [landed + 3, 0.8, io], [landed + 10, 1.06, io], [landed + 16, 1, L]])
  const film = latest<Px>(f, [{ at: 24, eyes: { k: 'open' }, waving: false }, { at: 32, eyes: { k: 'happy' }, waving: true }, { at: end + 1, eyes: { k: 'open', dy: 4 }, waving: false },
    { at: landed + 1, eyes: { k: 'closed' }, waving: false }, { at: landed + 7, eyes: { k: 'happy' }, waving: true }], { eyes: { k: 'closed' }, waving: false })
  s.hero({ from: { x: sway * 5, y: -high * kk }, turn: sway * 0.13, sx: (2 - sy) * grown, sy: sy * grown, alpha: f < burst + 1 ? 0 : 1, eyes: film.eyes, waving: film.waving })

  // Foam where it sits, over its feet.
  const foam = k(f, [[burst, 0, L], [burst + 3, 1, L], [landed - 6, 1, L], [landed, 0, L]])
  if (foam > 0) water(at(s.g, c.x, ground - high * kk + 4).scale(0.92 + 0.08 * Math.sin(f * 0.8), 1).translate(-56, -12).opacity(foam), 3, 14,
    (x, y) => x >= [2, 0, 1][y] && x <= [11, 13, 12][y] ? (y === 2 ? 0xc4e8ff : (x + y) % 5 === 3 ? 0xe6f4ff : 0xffffff) : null)
  // Drops: falling away from the top while the jet stands, and thrown up as it lands.
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1, far = 34 + ((i * 29) % 52), first = 20 + ((i * 7) % 18), lasts = 18, col = [0x9ad8ff, 0x6cc0f7, 0xc4e8ff][i % 3]
    const n = f < first + lasts ? 0 : 1, p = (f - first - n * lasts) / lasts, from = first + n * lasts
    if (p > 0 && p < 1 && from < end - 4) {
      const top = high * jet(from), size = [6, 8, 10][i % 3]
      s.g.copy().opacity(p > 0.9 ? (1 - p) * 10 : 1).fill(rect(c.x + side * (30 + far * p) - size / 2, ground - top - 34 * Math.sin(Math.PI * Math.min(1, p * 1.6)) * (p < 0.625 ? 1 : 0) + top * Math.max(0, p - 0.2) ** 2 / 0.64 - size / 2, size, size), col)
    }
    const q = (f - landed) / (16 + (i % 4) * 3), size = [8, 6, 10][i % 3]
    if (q > 0 && q < 1) s.g.copy().opacity(q > 0.8 ? (1 - q) * 5 : 1).fill(rect(c.x + side * (40 + (far + 10) * q) - size / 2, ground - (40 + ((i * 23) % 60)) * Math.sin(Math.PI * q) - size / 2, size, size), col)
  }
  sparkles(s, landed + 6)
}

// MARK: Gungun: it rolls in head over heels, runs into the bamboo and bounces back to sit down, dizzy, under the falling leaves.
const LEAF = ['..ggg....', '.gggg....', '...gg....', '.........', '....ggg..', '....gggg.']
function bamboo(s: Stage) {
  const { f, rest, c, box } = s, ground = rest.y + box * 0.3, hit = 40, left = -c.x - 80
  const x = (t: number) => k(t, [[6, left, [0.3, 0.3, 0.7, 0.9]], [hit, 34, [0.1, 0.6, 0.4, 1]], [58, 0, L]])
  for (const [dx, tall, cell, start] of [[-146, 22, 5, 4], [158, 26, 5, 6], [122, 30, 6.5, 0]]) {
    const grown = k(f, [[start, 0, out], [start + 14, 1.06, io], [start + 20, 1, L], [86, 1, fall], [98, 0, L]])
    if (grown <= 0) continue
    const since = f - hit, sway = since > 0 && dx === 122 ? Math.sin(since * 0.42) * 0.13 * Math.exp(-since / 16) : 0
    const rows = Array.from({ length: tall }, (_, row) => {
      const stem = row % 6 === 5 ? 'GGG' : 'ygg'
      return row < 12 ? LEAF[row % 6].slice(0, 3) + stem + LEAF[row % 6].slice(6) : '...' + stem + '...'
    })
    pixelCells(at(s.g, c.x + dx, ground + 2).rotate(sway).scale(1, grown).translate(-4.5 * cell, -tall * cell), rows, 0, 0, cell)
  }
  shadow(s, 116, ground + 4, x(f), 1, k(f, [[6, 1, L], [86, 1, L], [94, 0, L]]))
  // As far round as it has rolled, and lifted as its corners pass under it.
  const turn = x(f) / 54, up = 46 * (Math.abs(Math.cos(turn)) + Math.abs(Math.sin(turn)) - 1)
  const dizzy = f > 58 && f < 86 ? Math.sin((f - 58) * 0.5) * 0.16 * (1 - (f - 58) / 28) : 0
  const sy = k(f, [[hit - 1, 1, out], [hit + 2, 1.08, io], [hit + 8, 1, L], [56, 1, out], [60, 0.88, io], [67, 1.03, io], [72, 1, L]])
  const film = latest<Px>(f, [{ at: 58, eyes: { k: 'star' }, waving: false }, { at: 72, eyes: { k: 'happy' }, waving: true }], { eyes: { k: 'closed' }, waving: false })
  s.hero({ from: { x: x(f), y: -up }, turn: turn + dizzy, sx: 2 - sy, sy, eyes: film.eyes, waving: film.waving })
  for (let i = 0; i < 12; i++) {
    const from = ((i * 37) % 110) - 30, p = clamp((f - hit - ((i * 5) % 13)) / 44)
    if (p <= 0) continue
    pixelCells(at(s.g, c.x + 100 - from * 1.6 * p - 60 * p + Math.sin(p * 9 + i) * 14, ground - 190 + ((i * 23) % 50) + 185 * p).rotate(Math.sin(p * 9 + i) * 0.9 + i).translate(-8, -8).opacity(p > 0.8 ? (1 - p) * 5 : 1),
      ['..gg', '.ggG', 'ggG.', 'gG..'], 0, 0, 4)
  }
}

// MARK: Longlong: it flies in after its pearl, once around and into the middle, its long body following on the same path; the clouds come up to meet it.
const CLOUD = ['......wwww..........', '....wwwwwwww..www...', '..wwwwwwwwwwwwwwww..', '.wwwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwwwww', '.ssssssssssssssssss.']
function pearl(s: Stage) {
  const { f, rest, c, box } = s, arrived = 62, outside = Math.hypot(c.x, c.y) + 100
  const radius = (t: number) => k(t, [[0, outside, [0.2, 0.5, 0.6, 1]], [26, 120, io], [44, 108, [0.4, 0, 0.4, 1]], [arrived, 0, L]])
  const path = (t: number) => {
    const a = k(t, [[0, 2.5, [0.3, 0.2, 0.5, 1]], [arrived, 2.5 + 3 * Math.PI, L]]), r = radius(t)
    return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.9 }
  }
  // How far it has flown by each frame; the body is drawn where the head was.
  const flown = [0]
  for (let i = 0; i < 108; i++) { const a = path(i), b = path(i + 1); flown.push(flown[i] + Math.hypot(b.x - a.x, b.y - a.y)) }
  const passed = (t: number, back: number, late: number) => {
    const to = flown[Math.min(108, Math.floor(t))] - back, i = to > 0 ? flown.findIndex((d) => d >= to) : -1
    if (i <= 0) return Math.max(0, t - late)
    return Math.max(t - late, i - (flown[i] - to) / Math.max(0.001, flown[i] - flown[i - 1]))
  }
  const clouds = (list: [number, number, number, number][]) => {
    for (const [x, y, cell, late] of list) {
      const p = k(f, [[late, 0, out], [late + 20, 1, L], [86, 1, fall], [100, 0, L]])
      if (p > 0) pixelCells(at(s.g, rest.x + x + Math.sin(f * 0.05 + x) * 5, rest.y + y + (1 - p) * 90).translate(-10 * cell, -3 * cell).opacity(p), CLOUD, 0, 0, cell)
    }
  }
  clouds([[-112, 34, 5, 4], [118, 12, 4.4, 10]])
  // Its body, from the tail up: a gold back, a cream belly, smaller toward the tail.
  for (let i = 22; i >= 1; i--) {
    const then = passed(f, i * 27 - i * i * 0.35, i * 1.15), p = path(then), sc = (1.25 - i * 0.036) * Math.min(1, radius(then) / 70)
    if (sc <= 0.02) continue
    const g = at(s.g, rest.x + p.x, rest.y + p.y + 8).scale(sc).translate(-22, -22)
    for (const [x, y, w, h, col] of [[14, 0, 16, 8, 0xf0742e], [4, 6, 36, 34, 0x43b581], [0, 14, 44, 20, 0x329a6b], [10, 30, 24, 10, 0xf6e3b8]]) g.fill(rect(x, y, w, h), col)
  }
  const p = path(f), way = Math.min(0.4, Math.max(-0.4, (path(f + 1).x - p.x) * 0.035))
  const sy = k(f, [[arrived - 4, 1, out], [arrived + 3, 0.84, io], [arrived + 10, 1.06, io], [arrived + 17, 1, L]]), near = k(f, [[0, 0.72, io], [arrived, 1, L]])
  s.hero({ from: p, turn: way, sx: (2 - sy) * near, sy: sy * near, eyes: f >= arrived ? { k: 'happy' } : { k: 'open' }, waving: f >= arrived })
  clouds([[-6, box * 0.3 + 16, 8, 14]])
  // The pearl keeps just ahead, then hangs over its head and shines.
  const ahead = path(Math.min(f + 9, 48)), m = k(f, [[39, 0, io], [arrived + 2, 1, L]])
  const sc = 0.9 + k(f, [[arrived + 2, 0, out], [arrived + 7, 0.5, io], [arrived + 16, 0.1, L]]), up = k(f, [[34, 0, io], [44, 75, L], [54, 75, io], [arrived + 2, 0, L]])
  const g = at(s.g, rest.x + ahead.x * (1 - m), rest.y + ahead.y * (1 - m) - box * 0.48 * m - up).scale(sc).opacity(k(f, [[84, 1, L], [92, 0, L]]))
  g.fill(ellipse(-29, -29, 58, 58), gradient(g, 29, [[0, '#fff'], [0.3, '#ffe08a'], [0.55, '#ffc83d'], [0.58, 'rgb(255 200 61 / 0.3)'], [1, 'rgb(255 200 61 / 0)']]))
  sparkles(s, arrived + 3)
}

// MARK: Jiujiu: nine foxfires light up in a ring and whirl together; the fox leaps out of the flash, and its tails open like a fan.
const FIRE = ['....v....', '....vv...', '...vvv...', '..vvpvv.v', 'v.vpppvvv', 'vvvppppvv', 'vvppccppv', 'vvpccccpv', '.vppccpv.', '..vvvvv..']
function foxfire(s: Stage) {
  const { f, rest, box } = s, met = 42, landed = 60
  shadow(s, 116, rest.y + box * 0.3 + 4, 0, 1, k(f, [[50, 0, L], [landed, 1, L], [86, 1, L], [94, 0, L]]))
  const sy = k(f, [[50, 1.12, fall], [landed - 1, 1.1, out], [landed + 3, 0.82, io], [landed + 10, 1.06, io], [landed + 16, 1, L]])
  const grown = Math.max(0.001, k(f, [[met, 0, out], [met + 10, 1, L]]))
  const fox: Hero = { from: { x: 0, y: k(f, [[met, 0, out], [51, -70, fall], [landed, 0, L]]) }, turn: k(f, [[met, -2 * Math.PI, out], [landed - 4, 0, L]]), sx: (2 - sy) * grown, sy: sy * grown, alpha: f < met ? 0 : 1 }
  // Shut, the tails stand together behind its back; they open from the middle one out.
  for (const i of TAIL_ORDER) {
    const late = landed + 2 + Math.abs(i - 4) * 2.2, open = k(f, [[late, 0, out], [late + 7, 1.12, io], [late + 13, 1, L]]), size = 0.55 + 0.45 * Math.min(1, open), root = box * 0.13
    s.hero({ ...fox, paint: (g) => { const t = g.translate(0, root).rotate(tailAngle(i) * (open - 1)).scale(size).translate(0, -root).translate(-box / 2, -box / 2).scale(box / 200); for (const [n, p] of tails()[i]) t.fill(p, n) } })
  }
  s.hero({ ...fox, tails: false, eyes: f >= landed + 8 ? { k: 'happy' } : f >= landed - 6 ? { k: 'open' } : { k: 'closed' }, waving: f >= landed + 8 })
  // The flash they meet in.
  const flash = k(f, [[met - 10, 0, L], [met, 1, L], [met + 12, 0, L]])
  if (flash > 0) {
    const g = at(s.g, rest.x, rest.y).scale(k(f, [[met - 10, 0.05, fall], [met, 0.7, out], [met + 10, 1.5, L]])).opacity(flash)
    g.fill(ellipse(-130, -130, 260, 260), gradient(g, 130, [[0, '#fff3e2'], [0.3, '#ffc3dc'], [0.6, 'rgb(179 151 251 / 0.6)'], [1, 'rgb(179 151 251 / 0)']]))
  }
  if (f < met) for (let i = 0; i < 9; i++) {
    const lit = i * 2.2, sc = k(f, [[lit, 0, out], [lit + 5, 1.3, io], [lit + 9, 1, L], [30, 1, L], [met, 0.6, L]])
    if (sc <= 0) continue
    const a = (i * 2 * Math.PI) / 9 - Math.PI / 2 + k(f, [[8, 0, [0.6, 0, 0.9, 0.6]], [met, 3 * Math.PI, L]]), r = k(f, [[0, 104, L], [22, 112, [0.6, 0, 0.8, 0.5]], [met, 0, L]])
    const g = at(s.g, rest.x + Math.cos(a) * r, rest.y + Math.sin(a) * r).scale(sc, sc * (1 + 0.14 * Math.sin(f * 1.1 + i * 2))).translate(-18, -20)
    FIRE.forEach((row, j) => [...row].forEach((ch, n) => { if (ch !== '.') g.fill(rect(n * 4, j * 4, 4.3, 4.3), ch === 'v' ? 0x9a7bf0 : ch === 'p' ? 0xff9ec4 : 0xfff3e2) }))
  }
  sparkles(s, landed + 6)
}

export const ACTS: Record<Exclude<MascotName, 'baobao'>, (s: Stage) => void> = {
  huhu: prowl, fengfeng: rebirth, miaomiao: fortune, pixel: fountain, gungun: bamboo, longlong: pearl, jiujiu: foxfire,
}
