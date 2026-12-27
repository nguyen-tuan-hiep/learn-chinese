import { ellipse, G, type Pt } from '@/lib/gfx'
import { mascotHand } from '@/components/mascot/mascots'
import * as Flat from './flat'
import { ball, blink, box, cells, han, key, mascot, mirrored, P, since, type Kit } from './pixels'

/*
 * The festivals' scenes (iOS App/Views/FestivalScenes.swift); each is a toy of its own. `t` is a clock for what never stops,
 * and `taps` what the finger has done: every position is worked out from them, so nothing is stored between frames.
 */

const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, exp = Math.exp, PI = Math.PI
const rad = (d: number) => (d * PI) / 180
const mod = (a: number, b: number) => ((a % b) + b) % b

/** A four-pointed sparkle filling the box (iOS Sparkle). */
export function sparkle(x: number, y: number, w: number, h: number) {
  const c = { x: x + w / 2, y: y + h / 2 }, hw = w / 2, hh = h / 2, k = 0.18, p = new Path2D()
  p.moveTo(c.x, c.y - hh)
  p.quadraticCurveTo(c.x + hw * k, c.y - hh * k, c.x + hw, c.y)
  p.quadraticCurveTo(c.x + hw * k, c.y + hh * k, c.x, c.y + hh)
  p.quadraticCurveTo(c.x - hw * k, c.y + hh * k, c.x - hw, c.y)
  p.quadraticCurveTo(c.x - hw * k, c.y - hh * k, c.x, c.y - hh)
  return p
}

// 春节: New Year's Eve at the temple gate. The mascot drums on a big red drum; a tap is a great beat that sends a firework up
// to the finger, where it bursts about a New Year word, and sets off the firecrackers on the gate.

const LION = mirrored([
  '............y', '...........yg', '.ww....rrrryg', 'wyyw.rrrrrrry', 'wyywrrwwwrrrr', '.wwrrwwkwwrrr',
  '..rrrwwkwwrry', '..rrrrwwwrryy', '.wrrrrrrrrryy', 'wwwwyyyyyyyyy', 'wwwwwwwwwwwww', '.ww.ww.ww.ww.',
])
export const LANTERN = mirrored(['..yy', '.rrr', 'rrrr', 'rryr', 'rrrr', '.rrr', '..yy', '...y'])
const NEW_YEAR = ['福', '春', '财', '喜', '乐', '吉']
const red = 0xe0483e, wine = 0xb93029, gold = 0xffc83d, amber = 0xd99a1e
const FIREWORKS: [number, number][] = [[0xff5a4f, 0xffc83d], [0xffc83d, 0xfff0b0], [0xff7eb6, 0xffd6e8], [0x35d0a5, 0xffe27a], [0x5cb8ff, 0xd8efff], [0xb98cff, 0xffc83d]]
const BOOM = 0.2, BURST = 0.62

/** It climbs from `from`, bursts at `at`, and its sparks slow, sink and go out. `s` is how long ago it was let off. */
function firework(g: G, at: Pt, from: number, s: number, burst: number, radius: number, kind: number, o: { start?: number; faint?: number; word?: string } = {}) {
  const [main, tip] = FIREWORKS[kind % FIREWORKS.length], cell = radius > 40 ? 4 : 3, faint = o.faint ?? 1
  const spark = (x: number, y: number, d: number, n: number, opacity: number) => {
    // Pixel sparks keep to a grid.
    if (P.flat) g.fill(ellipse(x - d / 2, y - d / 2, d, d), n, opacity)
    else box(g, Math.round(x / cell) * cell, Math.round(y / cell) * cell, cell, cell, n, opacity)
  }
  if (s <= 0) return
  if (s < burst) {
    for (let i = 0; i < 7; i++) {
      const q = min(1, max(0, s / burst - i * 0.05)), e = 1 - (1 - q) * (1 - q), x0 = o.start ?? at.x
      spark(x0 + (at.x - x0) * e, from + (at.y - from) * e, i === 0 ? 6 : 4.5 - i * 0.4, i === 0 ? tip : gold, faint * (1 - i * 0.13))
    }
    return
  }
  const q = s - burst
  if (q >= 2) return
  const fade = key(q, [[0.7, 1], [1.6, 0]]) * faint
  if (q < 0.16) g.fill(ellipse(at.x - radius * 0.5, at.y - radius * 0.5, radius, radius), tip, (0.16 - q) * 4 * faint)
  // A ball of two shells; a ring about a small one; or a willow, whose long trails hang down.
  const shape = kind % 3, willow = shape === 2
  const shells: [number, number, number][] = shape === 0 ? [[16, 1, main], [10, 0.6, tip]] : shape === 1 ? [[20, 1, tip], [8, 0.45, main]] : [[14, 0.95, main], [8, 0.5, tip]]
  shells.forEach(([count, reach, n], k) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + k * 0.5) / count) * 2 * PI
      for (let trail = 0; trail < (willow ? 7 : 5); trail++) {
        const u = q - trail * (willow ? 0.075 : 0.045)
        if (u <= 0) break
        const r = radius * reach * (1 - exp(-u * 4.5)), sink = u * u * radius * (willow ? 0.62 : 0.24)
        // Near its end it glitters.
        const glint = q > 0.8 && (i + trail + Math.floor(q * 14)) % 3 === 0 ? 0.35 : 1
        spark(at.x + cos(a) * r, at.y + sin(a) * r + sink, (radius > 40 ? 5 : 3.4) * (1 - trail * 0.13), trail === 0 ? tip : n, fade * glint * (1 - trail * 0.17))
      }
    }
  })
  if (o.word) {
    const grow = key(q, [[0, 0.2], [0.2, 1.2], [0.34, 1]])
    const c = g.copy().opacity(key(q, [[1.3, 1], [1.9, 0]])).translate(at.x, at.y).scale(grow)
    // On a red diamond, as it hangs on doors.
    const d = c.copy().rotate(rad(45))
    box(d, -15, -15, 30, 30, gold); box(d, -13, -13, 26, 26, red)
    han(c, o.word, 0, 0, 22, 0xffe08a)
  }
}

/** A tiled roof with turned-up ends: its eaves at `y`, `h` as wide each way and `u` tall. */
function roof(g: G, x: number, y: number, h: number, u: number, n: number, shade: number, ridge: number) {
  if (P.flat) {
    const c = g.copy().translate(x, y), p = new Path2D(), at = (a: number, b: number) => [a * h, b * u] as const
    p.moveTo(...at(-1, -0.62)); p.bezierCurveTo(...at(-0.84, -0.2), ...at(-0.66, -0.5), ...at(-0.56, -1)); p.lineTo(...at(0.56, -1))
    p.bezierCurveTo(...at(0.66, -0.5), ...at(0.84, -0.2), ...at(1, -0.62)); p.quadraticCurveTo(...at(0.96, 0), ...at(0.82, 0)); p.lineTo(...at(-0.82, 0))
    p.quadraticCurveTo(...at(-0.96, 0), ...at(-1, -0.62)); p.closePath()
    Flat.shaded(c, p, n, shade, 0, u * 0.2)
    c.box(-h * 0.6, -u - 3, h * 1.2, 6, 3, ridge)
    return
  }
  const rows = max(2, Math.round(u / 4)), grid = (v: number) => Math.round(v / 4) * 4
  for (let r = 0; r < rows; r++) {
    const w = grid(h * (0.56 + 0.36 * (r / (rows - 1)) ** 1.5))
    box(g, x - w, y - (rows - r) * 4, w * 2, 4.3, r === rows - 1 ? shade : n)
  }
  const e = grid(h * 0.92)
  for (const side of [-1, 1]) for (let i = 0; i < 2; i++) box(g, x + side * (e + 2 + i * 4) - 2, y - 8 - i * 4, 4.3, 8, i === 0 ? shade : n)
  box(g, x - grid(h * 0.6), y - rows * 4 - 4, grid(h * 0.6) * 2, 4.3, ridge)
}

function gate(g: G, mid: number, ground: number, t: number, hit: number) {
  const leaf = 0x2f9c86, dark = 0x1f7467
  for (const side of [-1, 1]) {
    box(g, mid + side * 84 - 6, 50, 12, ground - 50, red); box(g, mid + side * 84 + 2, 50, 4, ground - 50, wine)
    box(g, mid + side * 84 - 9, ground - 10, 18, 10, 0xb9a79c)
  }
  box(g, mid - 96, 50, 192, 14, wine); box(g, mid - 96, 50, 192, 9, red)
  for (let i = 0; i < 12; i++) if (i !== 5 && i !== 6) box(g, mid - 86 + i * 15, 53, 5, 4, gold)
  for (let i = 0; i < 9; i++) box(g, mid - 84 + i * 20, 42, 8, 8, i % 2 === 0 ? 0x3f7fc4 : gold)
  roof(g, mid, 44, 122, 24, leaf, dark, gold)
  box(g, mid - 34, 10, 68, 12, red); roof(g, mid, 13, 56, 14, leaf, dark, gold)
  // The plaque, over both.
  box(g, mid - 27, 13, 54, 25, gold); box(g, mid - 24, 16, 48, 19, 0x7c211c); han(g, '新年', mid, 25.5, 17, 0xffe08a)
  for (const side of [-1, 1]) {
    const l = g.copy().translate(mid + side * 62, 64).rotate(rad(sin(t * 1.6 + side) * 5 + (hit > 0 ? sin(hit * 13) * 13 * exp(-hit * 2) : 0)))
    l.fill(ellipse(-26, -8, 52, 52), 0xffb52e, 0.16 + 0.03 * sin(t * 5))
    cells(l, LANTERN, -16, 2, undefined, Flat.lantern)
  }
}

function pagoda(g: G, x: number, ground: number, tiers: number, t: number) {
  const wall = 0x4d5a7c, tile = 0x36415f
  for (let i = 0; i < tiers; i++) {
    const w = 25 - i * 6, floor = ground - i * 32
    box(g, x - w, floor - 26, w * 2, 26, wall)
    for (const dx of i === tiers - 1 ? [0] : [-0.5, 0.5]) box(g, x + dx * w - 4, floor - 18, 8, 10, 0xffd166, 0.8 + 0.2 * sin(t * 1.3 + i * 2 + x + dx))
  }
  for (let i = 0; i < tiers; i++) roof(g, x, ground - i * 32 - 22, 38 - i * 7, 12, tile, 0x2a334c, tile)
  box(g, x - 2, ground - tiers * 32 - 14, 4, 14, tile)
}

/** A string of firecrackers from the eaves; a great beat sets them off. */
function crackers(g: G, x: number, top: number, side: number, t: number, hit: number) {
  const live = hit > 0 && hit < 1.5
  const c = g.copy().translate(x, top).rotate(rad(sin(t * 1.8 + side) * 3 + (live ? sin(hit * 40) * 5 * (1 - hit / 1.5) : 0)))
  box(c, -1, 0, 2, 78, amber)
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const k = c.copy().translate(0, 8 + i * 8).rotate(rad(P.flat ? s * -28 : 0))
    box(k, s > 0 ? 1 : -10, -2, 9, 5.5, i % 2 === 0 ? red : wine); box(k, s > 0 ? 8 : -10, -2, 2, 5.5, gold)
  }
  box(c, -5, 78, 10, 6, gold); box(c, -3, 84, 6, 9, red)
  if (!live) return
  // They go off from the bottom up, in flashes and scraps of red paper.
  const run = 82 - (hit / 1.5) * 76
  for (let i = 0; i < 3; i++) {
    if ((Math.floor(hit * 22) + i) % 2 !== 0) continue
    const r = i === 0 ? 9 : 6, at = { x: ((i * 7 + Math.floor(hit * 22) * 5) % 17) - 8, y: run + i * 7 - 6 }
    if (P.flat) c.fill(sparkle(at.x - r, at.y - r, r * 2, r * 2), i === 0 ? 0xfff0b0 : gold)
    else { box(c, at.x - r / 2, at.y - 1.5, r, 3, gold); box(c, at.x - 1.5, at.y - r / 2, 3, r, 0xfff0b0) }
  }
  for (let i = 0; i < 12; i++) {
    const u = hit - i * 0.1
    if (u <= 0 || u >= 0.8) continue
    box(g, x + (((i * 29) % 23) - 11) * (0.5 + u * 3), top + 82 - i * 6 + (-30 * u + 150 * u * u), 4, 3, i % 3 === 0 ? gold : red, 1 - u)
  }
}

function drum(g: G, x: number, top: number, ground: number) {
  for (const side of [-1, 1]) box(g, x + side * 32 - 4, top + 8, 8, ground - top - 8, 0x7a4426)
  if (P.flat) {
    const h = ground - top - 3, c = g.copy().translate(x, top), barrel = new Path2D()
    barrel.moveTo(-47, 0); barrel.quadraticCurveTo(-58, h / 2, -43, h - 4); barrel.quadraticCurveTo(0, h + 7, 43, h - 4)
    barrel.quadraticCurveTo(58, h / 2, 47, 0); barrel.closePath()
    Flat.shaded(c, barrel, red, wine, 11, 0)
    c.oval(0, 0, 48, 7.5, 0x7c211c); c.oval(0, -1.5, 46.5, 6.6, 0xe7b878); c.oval(0, -1.5, 34, 4.3, 0xd69c55)
    for (let i = 0; i < 11; i++) { const a = (i - 5) / 5.6; c.dot(a * 50, 6.5 + 6 * (1 - a * a), 1.9, gold) }
    c.dot(0, h * 0.64, 8.5, gold); han(c, '福', 0, h * 0.64, 12, wine)
    return
  }
  const rows = Math.floor((ground - top - 4) / 4)
  for (let r = 0; r < rows; r++) {
    const w = r === 0 || r === rows - 1 ? 48 : 52
    box(g, x - w, top + r * 4, w * 2, 4.3, r === rows - 1 ? wine : red); box(g, x + w - 8, top + r * 4, 8, 4.3, wine)
  }
  box(g, x - 48, top - 4, 96, 5, 0xe7b878); box(g, x - 48, top, 96, 4, 0x7c211c)
  for (let i = 0; i < 12; i++) box(g, x - 45 + i * 8, top + 5, 3, 3, gold)
  box(g, x - 9, top + 10, 18, 18, gold); han(g, '福', x, top + 19, 14, wine)
}

function stick(g: G, a: Pt, b: Pt) {
  if (P.flat) {
    g.stroke(`M${a.x} ${a.y}L${b.x} ${b.y}`, 0xb8703c, 3.6, { cap: 'round' })
    g.dot(b.x, b.y, 4, red); g.dot(b.x - 1, b.y - 1, 1.4, 0xff9a8f)
    return
  }
  const n = max(1, Math.floor(max(abs(b.x - a.x), abs(b.y - a.y)) / 3))
  for (let i = 0; i <= n; i++) { const k = i / n; box(g, a.x + (b.x - a.x) * k - 2, a.y + (b.y - a.y) * k - 2, 4, 4, 0xb8703c) }
  box(g, b.x - 4, b.y - 4, 8, 8, red)
}

/** Where a hand is, in the mascot's box. */
function drummerHand(left: boolean, up: number): Pt {
  if (!P.flat) return left ? { x: 20, y: 122 - up * 42 } : up > 0.5 ? { x: 174, y: 86 } : { x: 170, y: 110 }
  const arm = left ? min(2.2, max(0.2, (45 + up * 50) / 50)) : 0.15 + 1.75 * (0.43 + up * 0.57)
  const p = mascotHand(P.look, left, arm)
  return { x: p.x, y: p.y - 8 }
}

export const lunarNewYear: Kit = {
  id: 'lunarNewYear', name: 'Lunar New Year', note: '春节 · Drum up the fireworks',
  label: () => ['Mascot drumming under New Year fireworks', 'Beats the drum and sends up a firework'],
  height: 196, rest: () => 0.25, still: 1.15, fall: { count: 34, size: [5, 4], colors: [0xd8433a, 0xffc83d, 0xd8433a] },
  scene(g, width, height, t, taps) {
    const ground = height - 10, mid = width / 2, ago = since(taps), hit = ago - BOOM
    // Pagodas in the distance, out to the screen's edges.
    for (let k = 0; k < max(1, Math.floor((mid - 110) / 92) + 1); k++) {
      for (const side of [-1, 1]) pagoda(g, mid + side * (164 + k * 92), ground, (k + (side < 0 ? 0 : 1)) % 2 === 0 ? 3 : 2, t)
    }
    // Far fireworks go off by themselves, now on one side, now on the other.
    for (let i = 0; i < 2; i++) {
      const clock = t / 3.4 + i * 0.5 + 0.02, n = Math.floor(clock), s = (clock - n) * 3.4, side = i === 0 ? -1 : 1
      firework(g, { x: mid + side * (108 + ((n * 37) % 48)), y: 26 + ((n * 23) % 34) }, ground - 30, s, 0.7, 26, n + i * 2, { faint: 0.6 })
    }
    gate(g, mid, ground, t, hit)
    for (const side of [-1, 1]) crackers(g, mid + side * 113, 47, side, t, hit)
    // A carpet up to the drum, on the ground.
    box(g, 0, ground, width, 5, 0x8a6a5e)
    box(g, mid - 72, ground - 5, 144, 7, wine); box(g, mid - 72, ground - 5, 144, 3, gold)

    // The sticks take turns; at a tap both go up, come down together, and stay up for the firework.
    const beat = t * 2.6, busy = key(ago, [[0, 0], [0.07, 1], [1.9, 1], [2.2, 0]])
    const big = key(ago, [[0, 0.5], [0.1, 1.15], [BOOM, 0], [0.36, 0], [0.62, 1.1], [1.7, 1], [2.1, 0.3]])
    const raised = (left: boolean) => abs(sin(beat + (left ? 0 : PI / 2))) * 0.62 * (1 - busy) + big * busy
    const up = { left: raised(true), right: raised(false) }
    const stand = ground - (P.flat ? 37 : 30), head = ground - 36, hop = hit > 0 ? key(hit, [[0, -1.2], [0.16, 0.9], [0.4, 0]]) : 0, bob = abs(sin(beat)) * 0.3
    mascot(g, mid - 50, stand, {
      rise: hop + bob, tilt: sin(beat) * 1.6,
      hand: { x: P.flat ? 30 : 20, y: P.flat ? 105 - up.left * 50 : 122 - up.left * 42 }, waving: P.flat || up.right > 0.5, raised: 0.43 + up.right * 0.57,
      happy: ago > BURST && ago < 2.4, blink: blink(t),
      dress: (m) => cells(m, LION, 35, 30, 5, Flat.lion),
    })
    // The drum gives under a beat, and the sticks lie over it.
    const give = hit > 0 ? sin(hit * 34) * exp(-hit * 7) * 3.5 : 0
    drum(g, mid, head + give, ground - 5)
    for (const left of [true, false]) {
      const k = left ? up.left : up.right, side = left ? -1 : 1
      const hand = drummerHand(left, k), held = { x: mid - 50 + hand.x / 2, y: stand - 80 + hand.y / 2 }
      const low = { x: mid + side * 26, y: head - 2 + give }, high = { x: held.x + side * 7, y: held.y - 27 }
      const p = min(1, max(0, k)), tip = { x: low.x + (high.x - low.x) * p + side * sin(PI * p) * 14, y: low.y + (high.y - low.y) * p }
      stick(g, held, tip)
    }
    if (hit > 0 && hit < 0.5) {
      // The sound of it.
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        const a = -0.15 - i * 0.5, r = 54 + hit * 50
        box(g, mid + side * cos(a) * r - 2, stand + sin(a) * r * 0.7, 4, 4, gold, 1 - hit * 2)
      }
    }
    taps.recent.forEach((tap, i) => {
      if (tap.ago <= BOOM) return
      const n = taps.count - taps.recent.length + i, at = { x: min(width - 30, max(30, tap.at.x)), y: min(ground - 60, max(-20, tap.at.y)) }
      firework(g, at, stand - 8, tap.ago - BOOM, BURST - BOOM, 70, n, { start: mid, word: NEW_YEAR[n % NEW_YEAR.length] })
    })
  },
}

// 端午节: a dragon boat race down a river, against a crew of zongzi. Each tap is a hard stroke; stop, and they pull ahead.

const ZONGZI = mirrored(['....g', '...gg', '...gG', '..ggg', '..ccc', '.gggg', '.gegg', 'ggggg'])
const HEAD = ['....y..y....', '...yggyy....', '..gggggg.y..', '.ggwegggyy..', 'ggggggggg...', 'rrggggggyy..', '.wwrggggg...', 'rrrrgggggyy.', '....ggggggg.', '.....ggggggg']
const TAIL = ['....gg', '...ggy', '..ggy.', '.ggg..', 'gggg..']

function hull(g: G, x: number, deck: number, paint: number, dark: number) {
  if (P.flat) Flat.hull(g, x, deck, paint, dark)
  else {
    ;([[0, 0xffc83d], [2, paint], [5, paint], [12, dark]] as [number, number][]).forEach(([inset, n], i) => box(g, x - 74 + inset, deck + i * 5, 148 - inset * 2, 5.3, n))
    for (let i = 0; i < 9; i++) box(g, x - 62 + i * 15, deck + 7, 5, 5, 0xffc83d)
  }
  cells(g, HEAD, x - 104, deck - 32, undefined, Flat.dragon)
  cells(g, TAIL, x + 66, deck - 15, undefined, Flat.dragonTail)
}

/** A line of water sliding past to the right. */
function waves(g: G, width: number, y: number, run: number) {
  const span = width + 44, n = Math.floor(span / 22)
  for (let i = 0; i < n; i++) {
    const x = mod(i * 22 + run, n * 22) - 22
    box(g, x, y + (i % 2) * 3, i % 3 === 0 ? 20 : 13, 3, i % 3 === 1 ? 0x7cc4ff : 0x4aa8e0)
  }
}

export const dragonBoat: Kit = {
  id: 'dragonBoat', name: 'Dragon Boat', note: '端午节 · Race the zongzi',
  label: () => ['Mascot racing a dragon boat', 'Rows harder'],
  rest: () => 0, still: 1.2, fall: { count: 18, size: [10, 3], colors: [0x4f9a4a, 0x7dbb5e] },
  scene(g, width, height, t, taps) {
    const water = height - 26, mid = width / 2
    // A stroke's push comes at once and wears off; what it carried the boat stays.
    let push = 0, run = t * 26, stroke = t * 2.6
    for (const tap of taps.recent) {
      push += key(tap.ago, [[0, 0], [0.35, 1]]) * exp(-max(0, tap.ago - 0.35) * 0.55)
      stroke += 2 * PI * key(tap.ago, [[0, 0], [0.45, 1]])
      run += 70 * (1 - exp(-tap.ago * 1.6))
    }
    // Forgotten taps have all run their course: they still count.
    run += (taps.count - taps.recent.length) * 70
    // How far ahead: 0 behind the zongzi, 1 well clear of them.
    const lead = 1 - exp(-push * 0.36)

    // The hills on the far bank, two ranges at two speeds.
    for (const [depth, n, tall] of [[0.25, 0x9cc9b8, 38], [0.5, 0x7bb58c, 22]]) {
      const rise = (world: number) => ((sin(world * 0.021) + sin(world * 0.05 + 1.3) * 0.5 + 1.5) / 3) * tall + 4
      if (P.flat) { Flat.strip(g, width, water - 4, n, (x) => water - 8 - rise((x - run * depth) * (tall / 30)), 0.55); continue }
      for (let i = 0; i <= Math.floor(width / 8); i++) {
        const at = i * 8 - mod(run * depth, 8), k = Math.floor((run * depth) / 8)
        const world = (i - k) * 8 * (tall / 30)
        const h = Math.round((((sin(world * 0.021) + sin(world * 0.05 + 1.3) * 0.5 + 1.5) / 3) * tall) / 4) * 4 + 4
        // Drifting right as the boats go left.
        box(g, at + 2 * mod(run * depth, 8) - 8, water - 8 - h, 8.4, h, n, 0.55)
      }
    }
    waves(g, width, water - 8, run * 0.8)

    // The zongzi's boat, further off and smaller, ahead until it's overtaken.
    const far = g.copy().translate(mid - 108 + lead * 222 + sin(t * 0.6) * 7, water - 2).scale(0.62)
    const theirs = t * 4, dip = sin(theirs) * 2
    for (let i = 0; i < 3; i++) {
      const hop = abs(sin(theirs / 2 + i * 0.6)) * 5
      cells(far, ZONGZI, i * 44 - 62, -52 - hop - dip, undefined, Flat.zongzi)
      const oar = far.copy().translate(i * 44 - 58, -22 - dip).rotate(rad(26 + cos(theirs) * 24))
      box(oar, -2, -6, 4, 34, 0x9a5a2a); box(oar, -4, 22, 8, 10, 0xd99a1e)
    }
    hull(far, 0, -18 - dip, 0x4585e6, 0x173f7d)
    waves(g, width, water, run)

    // The mascot's boat.
    const hard = since(taps) < 0.5, bob = sin(stroke) * 2, boat = mid + 58 - lead * 100, deck = water - 10 - bob, x = boat - 50
    const hand = { x: 6 + cos(stroke) * 16, y: 112 + sin(stroke) * 10 }
    mascot(g, x, water + 2 - bob, {
      lean: -cos(stroke) * (hard ? 0.9 : 0.35), hand, happy: push > 0.8, blink: blink(t),
      dress: (m) => {
        box(m, 40, 74, 121, 10, 0xd8433a)
        box(m, 160, 72 - sin(stroke) * 4, 12, 7, 0xd8433a); box(m, 164, 80, 12, 7, 0xa82a24)
      },
    })
    hull(g, boat, deck, 0xd8433a, 0xa82a24)
    const oar = g.copy().translate(x + hand.x / 2, water - 78 - bob + hand.y / 2).rotate(rad(22 + cos(stroke) * 22))
    box(oar, -2, -14, 4, 40, 0x9a5a2a); box(oar, -5, 24, 10, 14, 0xd99a1e)
    // Spray from the blade and the bow, by how hard it's going.
    for (let i = 0; i < Math.floor(min(14, push * 5)); i++) {
      const p = (t * 1.9 + i * 0.37) % 1, bow = i % 2 === 0
      box(g, (bow ? boat - 84 : x + 4) + p * (20 + i * 4), water + 4 - sin(PI * p) * (9 + ((i * 5) % 16)), 4, 4, i % 3 === 0 ? 0xb7dcf6 : 0x7cc4ff, 1 - p * 0.6)
    }
    waves(g, width, water + 8, run * 1.3)
    waves(g, width, water + 17, run * 1.6)
    for (const tap of taps.recent) {
      if (tap.ago >= 1) continue
      han(g.copy().opacity(key(tap.ago, [[0.6, 1], [1, 0]])), '加油！', x + 66, water - 66 - tap.ago * 22, 17 * key(tap.ago, [[0, 0.4], [0.15, 1.15], [0.25, 1]]), 0xd8433a)
    }
  },
}

// 中秋节: the mascot rocks in a crescent moon, with the jade rabbit pounding on its cloud. A tap lets a sky lantern go from
// there, with a word of the festival on it.

const CAKE = ['..YYYYYYYY..', '.YnYnYYnYnY.', 'YYYYYYYYYYYY', 'nYnYnYnYnYnY', '.nnnnnnnnnn.']
const RABBIT = ['..w.w...', '..w.w...', '..www...', '.swwew..', '.swwwww.', 'swwwww..', 'swwwwww.', 'sswwww..']
const CLOUD = ['....wwww......', '..wwwwwwww.ww.', '.wwwwwwwwwwwww', 'wwwwwwwwwwwwww', '.ssssssssssss.']
const SKY = ['.oooooo.', 'oyyyyyyo', 'oyyyyyyo', 'oyyyyyyo', 'oyyyyyyo', '.oyyyyo.', '.OOOOOO.', '...yy...']
const MOON_WORDS = ['月', '圆', '家', '饼', '兔', '乐']

export const midAutumn: Kit = {
  id: 'midAutumn', name: 'Mid-Autumn', note: '中秋节 · Lanterns by the moon',
  label: () => ['Mascot rocking in a crescent moon', 'Lets a lantern go'],
  rest: () => 0, still: 1.2, fall: { count: 34, size: [4, 4], colors: [0xffc83d, 0xf0a030] },
  scene(g, width, height, t, taps) {
    const mid = width / 2, side = max(88, min(width * 0.33, 170))
    for (let i = 0; i < Math.floor(width / 26); i++) {
      const on = 0.35 + 0.65 * abs(sin(t * 0.9 + i * 1.7))
      box(g, i * 26 + ((i * i * 7) % 19), 6 + ((i * 41) % 66), 3, 3, 0xf0b93a, on * 0.8)
    }
    // Lanterns let go long ago, far off.
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.035 + i * 0.27) % 1
      cells(g.copy().opacity(0.75 * sin(PI * p)), SKY, width * (0.06 + 0.27 * i) + sin(t * 0.5 + i) * 5, height * (1 - p) - 20, 1.6, Flat.sky)
    }
    // The rabbit pounds rice in its mortar on one cloud; mooncakes wait on the other.
    const drift = sin(t * 0.7) * 4, beat = abs(sin(t * 3.2)), left = mid - side - 26 + drift, right = mid + side - 26 - drift
    cells(g, CLOUD, left, 96, undefined, Flat.cloud)
    cells(g, RABBIT, left + 4, 72 + beat * 2, 3.4, Flat.rabbit)
    box(g, left + 36, 88, 16, 12, 0x9a5a2a); box(g, left + 34, 86, 20, 4, 0xb87440)
    box(g, left + 42, 64 + beat * 10, 4, 20, 0x6b3a1c); box(g, left + 28, 80 + beat * 5, 15, 4, 0xeaf4fb)
    cells(g, CLOUD, right, 82, undefined, Flat.cloud)
    for (let i = 0; i < 2; i++) cells(g, CAKE, right + 12, 69 - i * 13, 2.8, Flat.mooncake)

    // The crescent, a cradle hung from above the picture. Each tap pushes it the way it is going, from where it is: a push
    // starts at nothing and adds to the ones before, so the moon never jumps.
    const push = taps.recent.reduce((a, r) => a + (cos((t - r.ago) * 1.5) < 0 ? -14 : 14) * exp(-r.ago * 0.7) * sin(r.ago * 1.5), 0)
    const swing = sin(t * 1.5) * 4 + 12 * Math.tanh(push / 12)
    // Its arms go up and come down again; more taps keep them up.
    const up = max(0, ...taps.recent.map((r) => key(r.ago, [[0, 0], [0.25, 1], [1.3, 1], [1.6, 0]]))), low = P.flat ? 142 : 104
    const m = g.copy().translate(mid, -40).rotate(rad(swing)).translate(0, 124)
    m.fill(ellipse(-74, -64, 148, 134), 0xffd76a, 0.14)
    // Sitting down in it, feet out of sight; it leans against the swing to keep its seat.
    mascot(m, -45, P.flat ? 32 : 35, {
      tilt: -swing * 0.7, hand: up > 0 ? { x: 4, y: low + (62 + sin(t * 12) * 8 - low) * up } : undefined,
      waving: up > (P.flat ? 0 : 0.5), raised: up, happy: since(taps) < 2.5, blink: blink(t),
    })
    if (P.flat) Flat.moon(m)
    else {
      for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) {
        const x = i * 4, y = j * 4
        if (x * x + y * y > 57 * 57 || (x - 5) * (x - 5) + (y + 27) * (y + 27) <= 51 * 51) continue
        box(m, x, y, 4.3, 4.3, x * x + y * y > 51 * 51 && y > x ? 0xf5cf63 : 0xffe08a)
      }
      for (const [x, y] of [[-34, 30], [-6, 42], [24, 34]]) box(m, x, y, 8, 5, 0xf0c553)
    }
    taps.recent.forEach((tap, i) => {
      if (tap.ago >= 8) return
      const q = tap.ago, pop = key(q, [[0, 0.2], [0.2, 1.15], [0.35, 1]]), n = taps.count - taps.recent.length + i
      const x = tap.at.x + sin(q * 1.6) * 7, y = tap.at.y - max(0, q - 0.3) * 24
      const c = g.copy().opacity(min(1, max(0, (y + 100) / 60)) * key(q, [[7, 1], [8, 0]])).translate(x, y).scale(pop).rotate(rad(sin(q * 1.6) * 5))
      c.fill(ellipse(-30, -28, 60, 60), 0xffb52e, 0.18 + 0.05 * sin(t * 7))
      cells(c, SKY, -16, -16, undefined, Flat.sky)
      han(c, MOON_WORDS[n % MOON_WORDS.length], 0, -2, 18, 0xa82a24)
    })
  },
}

// 万圣节: a dressing-up box. Each tap goes off in a puff of smoke, and the mascot comes out as something else: a witch who
// flies off and back, a pumpkin that rolls, a ghost that fades, a vampire who scatters into bats.

const PUMPKIN = mirrored(['......g', '.....gG', '..oooOo', '.oooOoo', 'oooOooo', 'ooyOooo', 'oyyyooy', 'oooOooo', 'oyyyyyy', 'ooyyOyy', '.oooOoo', '..oooOo'])
const TOMB = mirrored(['..ttt', '.tttt', 'ttttt', 'ttTTT', 'ttttt', 'ttTTT', 'ttttt', 'ttttt', 'ttttt'])
export const HAT = mirrored(['............p', '...........pp', '...........pp', '..........ppp', '.........pppp', '.........pppp', '........ppppp', '.......pppppp', '.......oooooo', 'ppppppppppppp', '.PPPPPPPPPPPP'])
export const BATS = [['p.....p', 'pp.p.pp', '.ppppp.', '..ppp..'], ['..p.p..', '.ppppp.', 'ppppppp', 'p.....p']]
/** A sheet in 10-unit cells, with two holes the mascot looks out of. */
const SHEET = mirrored(['.....www', '...wwwww', '..wwwwww', '.swwwwww', '.swwwwww', 'swww...w', 'swww...w', 'swww...w', 'swwwwwww', 'swwwwwww', 'swwwwwww', 'swwwwwww'])
const SHELL = mirrored(['oO..Oo..', 'oOooOooo', '.OooOooo', '..ooOooo'])
const LID = mirrored(['.......g', '.......G', '....ooOo', '..ooOooo'])

function bat(g: G, x: number, y: number, t: number) {
  const beat = Math.floor(t * 8) % 2
  cells(g, BATS[beat], x, y, 3, Flat.bats[beat])
}

function ghost(g: G, mid: number, ground: number, t: number, s: number) {
  // It drifts about, thin air for a moment and then BOO, big and close.
  const boo = key(s, [[0.9, 0], [1.5, 0], [1.62, 1], [2.1, 1], [2.4, 0]])
  const c = g.copy().opacity(key(s, [[0.6, 1], [1, 0.12], [1.5, 0.12], [1.6, 1]]))
    .translate(mid + sin(t * 0.9) * 22 * (1 - boo), ground - 6 - sin(t * 1.8) * 5).scale(1 + boo * 0.35)
  mascot(c, -50, -6, {
    tilt: sin(t * 1.3) * 5, flying: true, happy: s > 1.5 && s < 2.8, blink: blink(t),
    dress: (m) => {
      cells(m, SHEET, 20, P.flat ? 28 : 40, 10, Flat.sheet(t))
      if (P.flat) return
      // The hem ripples.
      for (let i = 0; i < 8; i++) box(m, 20 + i * 20, 159, 20, 7 + sin(t * 4 + i * 1.2) * 6, i % 2 === 0 ? 0xeaf4fb : 0xb7d0ee)
    },
  })
}

function witch(g: G, width: number, ground: number, t: number, s: number) {
  // Up, away off the left edge, back in from the right, one loop, and it hovers.
  const out = width / 2 + 70
  const x = s < 1.5 ? key(s, [[0.7, 0], [1.5, -out]]) : key(s, [[1.5, out], [2.7, 0]])
  const hover = sin(t * 2.4) * 3, up = key(s, [[0.25, 4], [0.7, 20]])
  const swoop = s < 1.5 ? 0 : key(s, [[1.5, 24], [2.1, -12], [2.7, 0]])
  const loop = s > 2.8 && s < 3.6 ? key(s, [[2.8, 0], [3.6, -360]]) : 0
  // Stars trail from the bristles while it's off.
  if (s > 0.7 && s < 3.7) for (let i = 0; i < 7; i++) {
    const p = (s * 1.5 + i / 7) % 1
    box(g, width / 2 + x + 52 + p * 60, ground - 24 - up - swoop + ((i * 11) % 17), 4, 4, i % 2 === 0 ? 0xffc83d : 0x9a7ad8, 1 - p)
  }
  mascot(g, width / 2 - 50 + x, ground - up - swoop - hover, {
    tilt: s > 0.7 && s < 2.7 ? -8 : loop + sin(t * 1.6) * 2, flying: true, happy: s < 4.2, blink: blink(t),
    dress: (m) => {
      // Under Baobao's mouth, which is lower than a pixel mascot's face.
      const y = P.flat ? 143 : 128, sway = s > 0.7 && s < 2.7 ? 2 : sin(t * 2) * 1.2
      box(m, -8, y, 176, 8, 0x9a5a2a)
      box(m, 160, y - 6, 8, 20, 0xd8433a)
      if (P.flat) { Flat.bristles(m, 166, y + 4); cells(m, HAT, 35, 12, 5, Flat.witchHat(sway)); return }
      ;[30, 42, 46, 40, 28].forEach((w, i) => box(m, 168, y - 12 + i * 6.4, w, 6.6, i % 2 === 0 ? 0xffc83d : 0xd99a1e))
      // The hat's tip nods.
      cells(m, HAT.slice(4), 35, 41, 5)
      cells(m, HAT.slice(2, 4), 35 + Math.round(sway * 0.5) * 5, 31, 5)
      cells(m, HAT.slice(0, 2), 35 + Math.round(sway) * 5, 21, 5)
    },
  })
}

function roll(g: G, width: number, ground: number, t: number, s: number) {
  // It tips over and rolls to one side, bumps, rolls to the other, and comes back dizzy.
  const far = min(width / 2 - 50, 150)
  const x = key(s, [[0.7, 0], [1.5, -far], [1.7, -far + 8], [2.9, far], [3.1, far - 8], [3.9, 0]])
  const hop = key(s, [[1.5, 0], [1.6, 12], [1.75, 0], [2.9, 0], [3, 12], [3.15, 0]])
  const rolling = s > 0.7 && s < 3.9
  mascot(g, width / 2 - 50 + x, ground - hop, {
    rise: rolling ? 0 : key(s, [[0, 0], [0.4, -1.2], [0.6, 0.4], [0.7, 0]]),
    // As far round as it has rolled: a whole number of turns from home and back.
    tilt: rolling ? (x / far) * 360 : sin(t * 2.6) * (s < 5.4 ? 9 : 4), flying: rolling, waving: !rolling && s < 6, happy: !rolling, blink: rolling || blink(t),
    dress: (m) => {
      cells(m, SHELL, 20, P.flat ? 128 : 121, 10, Flat.shell)
      cells(m, LID, 60, P.flat ? 33 : 41, 5, Flat.lid)
    },
  })
}

function vampire(g: G, mid: number, ground: number, t: number, s: number) {
  // Gone in a cloud of bats, which wheel about and come together again.
  const apart = key(s, [[0.9, 0], [1.5, 1], [2.6, 1], [3.2, 0]]), whole = s < 0.95 || s > 3.1
  if (!whole) {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698 + s * 2.2
      bat(g, mid - 10 + cos(a) * (36 + ((i * 23) % 90)) * apart, ground - 50 + sin(a * 1.3) * 44 * apart, s + i * 0.07)
    }
    return
  }
  const flap = sin(t * 2.4) * 5, spread = key(s, [[3.1, 1], [3.4, 1], [3.9, 0]]) * (s < 90 && s > 3 ? 1 : 0)
  // The cape, behind: it flares as he turns up again.
  if (P.flat) Flat.cape(g, mid, ground, 46 + spread * 34 + flap * 0.4, flap * 0.6)
  else for (let i = 0; i < 9; i++) {
    const w = 34 + i * (2 + spread * 4), y = ground - 54 + i * 6
    box(g, mid - w - (flap * i) / 16, y, w * 2, 6.3, 0x432a73); box(g, mid - w + 5 - (flap * i) / 16, y, w * 2 - 10, 6.3, 0xa82a24)
  }
  mascot(g, mid - 50, ground, {
    rise: key(s, [[3.1, -1], [3.35, 1], [3.7, 0]]) + abs(sin(t * 1.2)) * 0.2, waving: s > 3.2 && s < 4.6, blink: blink(t),
    dress: (m) => {
      // Slicked hair to a point, and fangs.
      if (P.flat) return Flat.vampire(m)
      const rows = [0, 1, 2, 3, 3, 3, 4]
      ;[[64, 96], [40, 121], [40, 121], [40, 30], [131, 30], [88, 25], [94, 13]].forEach(([x, w], i) => box(m, x, 58 + rows[i] * 6, w, 6.4, 0x432a73))
      for (const x of [86, 108]) box(m, x, 119, 6, 9, 0xffffff)
    },
  })
}

export const halloween: Kit = {
  id: 'halloween', name: 'Halloween', note: '万圣节 · A new costume each tap',
  label: (n) => ['Mascot dressed as a ' + ['witch', 'pumpkin', 'ghost', 'vampire'][n % 4], 'Changes costume'],
  rest: () => 0.7, fall: { count: 24, size: [7, 5], colors: [0xf08a24, 0x6a45a8, 0xc9651a] },
  scene(g, width, height, t, taps) {
    const ground = height - 12, mid = width / 2
    // The graveyard: a moon, stones and lit pumpkins to either side.
    ball(g, mid + 66, 38, 27, 0xffe9a8, 0xffe08a)
    for (const [dx, stone] of [[-170, true], [-124, false], [-76, true], [78, false], [128, true], [172, false]] as [number, boolean][]) {
      if (abs(dx) >= mid + 10) continue
      if (stone) cells(g, TOMB, mid + dx - 15, ground - 27, 3, Flat.tomb)
      else {
        g.fill(ellipse(mid + dx - 27, ground - 40, 54, 50), 0xffb52e, 0.16 + 0.06 * sin(t * 8 + dx) * sin(t * 5))
        cells(g, PUMPKIN, mid + dx - 17, ground - 29, 2.4, Flat.pumpkin)
      }
    }
    box(g, 0, ground, width, 3, 0x6a45a8, 0.35)
    // The change happens inside the smoke.
    const s = since(taps), changed = s > 0.14, costume = (taps.count + (changed ? 0 : 3)) % 4, after = changed ? s : 99
    if (costume === 0) witch(g, width, ground, t, after)
    else if (costume === 1) roll(g, width, ground, t, after)
    else if (costume === 2) ghost(g, mid, ground, t, after)
    else vampire(g, mid, ground, t, after)
    if (s < 0.75) for (let i = 0; i < 11; i++) {
      const a = i * 2.4, far = key(s, [[0, 6], [0.5, 46]]) * (0.5 + (i % 3) * 0.3)
      ball(g.copy().opacity(key(s, [[0.2, 1], [0.75, 0]])), mid + cos(a) * far * 1.3, ground - 36 + sin(a) * far - s * 16, key(s, [[0, 9], [0.3, 20], [0.75, 8]]), i % 2 === 0 ? 0xc9b8ea : 0xa98fdc, 0x8a6cc8)
    }
  },
}
