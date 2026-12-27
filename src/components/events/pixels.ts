import { ellipse, G, hex, rect, rrect, type Pt } from '@/lib/gfx'
import { isFlat, paintMascot, pixelMascot } from '@/components/mascot/mascots'
import type { MascotName } from '@/store/settings'
import type { Art } from './flat'
import * as Flat from './flat'

/*
 * What the scenes are drawn with (iOS SeasonEvent.swift `Pixels`, PixelArt.swift): pixel art, or for a flat mascot its flat
 * double, keyframes, and the mascot in them.
 */

export { key } from '@/lib/gfx'

/** What falls over the app: how many, of what size and colours; `round` for snow and bubbles, or else scraps and leaves, which tumble. */
export interface Fall { count: number; size: [number, number]; colors: number[]; round?: boolean; up?: boolean; flakes?: number }
/** All that is an event's own (iOS SeasonEvent.Kit). The scene is drawn in a box `width` × `height` and may reach above it. */
export interface Kit {
  id: string; name: string; note: string
  /** What the scene shows after so many taps, and what a tap does, for screen readers. */
  label: (taps: number) => [string, string]
  height?: number
  /** How long after the last of `taps` the next one counts. */
  rest: (taps: number) => number
  /** Under Reduce Motion a tap shows one still moment, this long after it. */
  still?: number
  fall: Fall
  scene: (g: G, width: number, height: number, t: number, taps: Taps) => void
}

/** The taps on a scene: how many in all, and the latest few, oldest first, by how many seconds ago and where. */
export interface Taps { count: number; recent: { ago: number; at: Pt }[] }
export const since = (t: Taps) => t.recent.at(-1)?.ago ?? 99

/** The mascot the scenes are drawn for; set before each frame. */
export const P = { look: 'baobao' as MascotName, get flat() { return isFlat(this.look) } }
export const CELL = 4

const COLORS: Record<string, number> = {
  k: 0x4a4a52, e: 0x1f1410, w: 0xeaf4fb, s: 0xb7d0ee, c: 0xf6e3b8,
  r: 0xd8433a, R: 0xa82a24, o: 0xf08a24, O: 0xc9651a, y: 0xffc83d, Y: 0xd99a1e,
  g: 0x4f9a4a, G: 0x2f6b35, d: 0x173f7d, b: 0x4585e6, p: 0x6a45a8, P: 0x432a73, n: 0x9a5a2a, t: 0x9aa3b2, T: 0x6f7889, i: 0xff9dbb,
}

/** A cell for each letter `COLORS` knows, or for each # in `ink`; neighbours of one colour are painted as one box. */
export function pixelCells(g: G, rows: string[], x: number, y: number, cell: number, ink?: number) {
  rows.forEach((row, j) => {
    let i = 0
    while (i < row.length) {
      const ch = row[i]
      let n = 1
      while (row[i + n] === ch) n++
      const c = ink !== undefined && ch === '#' ? ink : COLORS[ch]
      if (c !== undefined) g.fill(rect(x + i * cell, y + j * cell, n * cell + 0.3, cell + 0.3), c)
      i += n
    }
  })
}

/** Writing small enough to need every pixel put by hand. */
export const WORDS: Record<string, string[]> = {
  大: ['..#..', '#####', '..#..', '.#.#.', '#...#'], 人: ['..#..', '..#..', '..#..', '.#.#.', '#...#'], 中: ['..#..', '#####', '#.#.#', '#####', '..#..'],
}

/** Pixel art; or `art`, the same picture for the flat mascots, 10 units to a cell. */
export function cells(g: G, rows: string[], x: number, y: number, cell = CELL, art?: Art) {
  if (art && P.flat) return art(g.copy().translate(x, y).scale(cell / 10))
  pixelCells(g, rows, x, y, cell)
}

/** Art drawn as its left half, made whole. */
export const mirrored = (half: string[]) => half.map((r) => r + [...r].reverse().join(''))

export function box(g: G, x: number, y: number, w: number, h: number, n: number, opacity = 1) {
  const thin = Math.min(w, h)
  // Flat, a small box is a dot, a thin one a bar with round ends, and the rest have soft corners.
  const p = !P.flat ? rect(x, y, w, h) : Math.max(w, h) <= 12.5 && Math.max(w, h) < thin * 1.6 ? ellipse(x, y, w, h) : rrect(x, y, w, h, thin <= 5 ? thin / 2 : Math.min(6, thin * 0.35))
  g.fill(p, n, opacity)
}

/** A ball of pixels (snow, rice, the moon), shaded on its left and bottom. */
export function ball(g: G, x: number, y: number, r: number, lit = 0xeaf4fb, shade = 0xb7d0ee) {
  if (P.flat) return Flat.ball(g, x, y, r, lit, shade)
  const n = Math.ceil(r / CELL)
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    if ((i * i + j * j) * CELL * CELL <= r * r) box(g, x + i * CELL, y + j * CELL, CELL + 0.3, CELL + 0.3, (j - i) * CELL > r * 0.75 ? shade : lit)
  }
}

export function han(g: G, text: string, x: number, y: number, size: number, n: number) {
  g.text(text, x, y, `bold ${size}px "LXGW WenKai GB", "Kaiti SC", "STKaiti", serif`, hex(n))
}

export const blink = (t: number) => t % 3.4 < 0.16

export interface MascotOptions {
  rise?: number; lean?: number; turn?: number; tilt?: number; flying?: boolean; hand?: Pt; waving?: boolean; raised?: number
  happy?: boolean; cool?: boolean; blink?: boolean; dress?: (m: G) => void
}

/**
 * The mascot at half size, its feet at `ground`, in a 200-point box of its own from `x`. `turn` is its width as it spins;
 * `tilt`, in degrees, is about its feet, or about its middle when it flies. `hand` is where the left hand reaches, in the box;
 * `dress` draws in the box too, over the mascot and moving with its head.
 */
export function mascot(g: G, x: number, ground: number, o: MascotOptions = {}) {
  const { rise = 0, lean = 0, turn = 1, tilt = 0, flying = false, hand, waving = false, raised = 1, happy = false, cool = false } = o
  const m = g.copy().translate(x, ground - 80).scale(0.5)
  const pivot = flying ? 110 : 160
  m.translate(100, pivot).rotate((tilt * Math.PI) / 180)
  // Never thinner than half: a mascot has a side too.
  m.scale(turn < 0 ? Math.min(-0.55, turn) : Math.max(0.55, turn), 1).translate(-100, -pivot)
  // In the air there is no shadow at its feet.
  if (flying) m.clip(rect(-100, -100, 400, 260))
  if (!P.flat) {
    pixelMascot(m, P.look, { eyes: cool ? { k: 'cool' } : o.blink ? { k: 'closed' } : happy ? { k: 'happy' } : { k: 'open', dx: -4 }, waving, rise, lean, hand })
    m.translate(lean * 10, -rise * 10)
  } else {
    m.translate(100 + lean * 6, 160).scale(1 - rise * 0.03, 1 + rise * 0.06).translate(-100, -168)
    // The short arm turns to where the hand would be: down, out, or up.
    paintMascot(m, P.look, cool ? 'cool' : happy ? 'happy' : 'idle', !!o.blink, {
      armL: hand ? Math.min(2.2, Math.max(0.2, (150 - hand.y) / 50)) : 0.15, armR: waving ? 0.15 + 1.75 * raised : 0.15,
    })
    m.translate(0, 8)
  }
  o.dress?.(m)
}
