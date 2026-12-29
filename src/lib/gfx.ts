/*
 * SwiftUI's GraphicsContext on a 2D canvas, with the iOS app's drawing shorthands (Shared/Icons.swift), so the mascots and
 * event scenes port line for line. A G is a value: `copy()` it before changing its transform, clip or opacity, as
 * `var c = ctx` does in Swift.
 */

export type Paint = number | string
export type Shape = Path2D | string
export interface Pt { x: number; y: number }

const cache = new Map<string, Path2D>()
export const path = (d: Shape) => {
  if (typeof d !== 'string') return d
  let p = cache.get(d)
  if (!p) { p = new Path2D(d); cache.set(d, p) }
  return p
}
/** Snow, and its shade, turn pale blue on the light theme's white page, where white is lost (iOS Color.scene). */
const SNOW: Record<number, [day: number, night: number]> = { 0xf4f9fd: [0xe0ecf7, 0xf0f7fc], 0xeaf4fb: [0xe0ecf7, 0xf0f7fc], 0xc4d8f0: [0xb5cee9, 0xbed4ef], 0xb7d0ee: [0xb5cee9, 0xbed4ef] }
const scene = (n: number) => SNOW[n]?.[document.documentElement.classList.contains('dark') ? 1 : 0] ?? n
export const hex = (n: number, a = 1) => a === 1 ? `#${n.toString(16).padStart(6, '0')}` : `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${a})`
const paint = (c: Paint) => (typeof c === 'number' ? hex(scene(c)) : c)

export const rect = (x: number, y: number, w: number, h: number) => { const p = new Path2D(); p.rect(x, y, w, h); return p }
export const ellipse = (x: number, y: number, w: number, h: number) => { const p = new Path2D(); p.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2); return p }
export const rrect = (x: number, y: number, w: number, h: number, r: number | number[]) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p }
/** A five-point star, plump as the iOS one (stroked and unioned: here widened by a round stroke of the same colour). */
export function star(x: number, y: number, r: number) {
  const p = new Path2D()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 === 0 ? r * 0.86 : r * 0.5
    if (i === 0) p.moveTo(x + k * Math.cos(a), y + k * Math.sin(a)); else p.lineTo(x + k * Math.cos(a), y + k * Math.sin(a))
  }
  p.closePath()
  return p
}

/** The length of an SVG path, for trimming a stroke to part of it. */
const lengths = new Map<string, number>()
export function pathLength(d: string) {
  let n = lengths.get(d)
  if (n === undefined) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    el.setAttribute('d', d); n = el.getTotalLength(); lengths.set(d, n)
  }
  return n
}

export interface StrokeStyle { cap?: CanvasLineCap; join?: CanvasLineJoin; dash?: number[]; phase?: number }

export class G {
  constructor(readonly c: CanvasRenderingContext2D, public m = new DOMMatrix(), public clips: { p: Path2D; m: DOMMatrix; rule?: CanvasFillRule }[] = [], public alpha = 1) {}
  copy() { return new G(this.c, DOMMatrix.fromMatrix(this.m), [...this.clips], this.alpha) }
  translate(x: number, y: number) { this.m.translateSelf(x, y); return this }
  scale(x: number, y = x) { this.m.scaleSelf(x, y); return this }
  /** In radians, as `rotate(by: .radians)`. */
  rotate(rad: number) { this.m.rotateSelf((rad * 180) / Math.PI); return this }
  clip(p: Shape) { this.clips.push({ p: path(p), m: DOMMatrix.fromMatrix(this.m) }); return this }
  /** Clips away `p`: what is drawn after shows only outside it (a path's `subtracting`). */
  clipOut(p: Shape) {
    const q = new Path2D(); q.rect(-1e5, -1e5, 2e5, 2e5); q.addPath(path(p))
    this.clips.push({ p: q, m: DOMMatrix.fromMatrix(this.m), rule: 'evenodd' }); return this
  }
  opacity(a: number) { this.alpha *= a; return this }

  private begin() {
    const c = this.c
    c.save()
    for (const k of this.clips) { c.setTransform(k.m); c.clip(k.p, k.rule) }
    c.setTransform(this.m)
    c.globalAlpha = this.alpha
    return c
  }
  fill(p: Shape, col: Paint, opacity = 1) {
    const c = this.begin()
    c.globalAlpha *= opacity
    c.fillStyle = paint(col); c.fill(path(p)); c.restore()
  }
  stroke(p: Shape, col: Paint, width: number, s: StrokeStyle = {}) {
    const c = this.begin()
    c.strokeStyle = paint(col); c.lineWidth = width; c.lineCap = s.cap ?? 'butt'; c.lineJoin = s.join ?? 'miter'
    if (s.dash) { c.setLineDash(s.dash); c.lineDashOffset = s.phase ?? 0 }
    c.stroke(path(p)); c.restore()
  }
  /** Text centred at (x, y), as `ctx.draw(Text, at:)`; or with (x, y) its bottom left `corner`. */
  text(t: string, x: number, y: number, font: string, col: Paint, corner = false) {
    const c = this.begin()
    c.font = font; c.fillStyle = paint(col); c.textAlign = corner ? 'left' : 'center'; c.textBaseline = corner ? 'bottom' : 'middle'; c.fillText(t, x, y); c.restore()
  }
  /** A small picture, its pixels kept square. */
  image(p: CanvasImageSource, x: number, y: number, w: number, h: number) {
    const c = this.begin()
    c.imageSmoothingEnabled = false; c.drawImage(p, x, y, w, h); c.restore()
  }

  // The shorthands of Icons.swift.
  shape(d: Shape, col: Paint) { this.fill(d, col) }
  line(d: Shape, col: Paint, width: number) { this.stroke(d, col, width, { cap: 'round', join: 'round' }) }
  dot(x: number, y: number, r: number, col: Paint) { this.oval(x, y, r, r, col) }
  oval(x: number, y: number, rx: number, ry: number, col: Paint) { this.fill(ellipse(x - rx, y - ry, rx * 2, ry * 2), col) }
  box(x: number, y: number, w: number, h: number, r: number, col: Paint) { this.fill(rrect(x, y, w, h, r), col) }
  /** A copy turned (degrees) and scaled about a point. */
  about(x: number, y: number, turn = 0, sx = 1, sy = 1) {
    return this.copy().translate(x, y).rotate((turn * Math.PI) / 180).scale(sx, sy).translate(-x, -y)
  }
  /** Draws `art`, made for the left of the 200-point box, and again mirrored on the right. */
  both(art: (g: G) => void) { art(this); art(this.about(100, 0, 0, -1)) }
  /** A shape in its shade, then lit from the upper left, with `marks` on it cut off at its edge. */
  shaded(d: string, lit: Paint, shade: Paint, marks: (g: G) => void = () => {}) {
    const c = this.copy().clip(d)
    c.fill(d, shade)
    c.copy().translate(-8, -5).fill(d, lit)
    marks(c)
  }
  /** Where to draw a limb: `along` it from its start, x being the way it goes, and about the `hand` at its end. */
  limb(a: Pt, b: Pt) {
    const along = this.copy().translate(a.x, a.y).rotate(Math.atan2(b.y - a.y, b.x - a.x))
    const long = Math.hypot(b.x - a.x, b.y - a.y)
    return { along, hand: along.copy().translate(long, 0), long }
  }
}

/** The value at `t` between keyframes (time, value), easing from each to the next (Pixels.key). */
export function key(t: number, frames: [number, number][]) {
  const next = frames.findIndex((f) => f[0] > t)
  if (next < 0) return frames[frames.length - 1][1]
  if (next === 0) return frames[0][1]
  const a = frames[next - 1], b = frames[next], p = (t - a[0]) / (b[0] - a[0])
  return a[1] + (b[1] - a[1]) * p * p * (3 - 2 * p)
}

/** Sets a canvas up for its CSS size and the screen's pixels, and gives a G scaled so the picture's `w`×`h` box fits, centred. */
export function fit(canvas: HTMLCanvasElement, w: number, h: number) {
  const dpr = Math.min(3, window.devicePixelRatio || 1), cw = canvas.clientWidth, ch = canvas.clientHeight
  if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr) }
  const c = canvas.getContext('2d')!
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height)
  const s = Math.min(cw / w, ch / h)
  return new G(c, new DOMMatrix().scale(dpr).translate((cw - w * s) / 2, (ch - h * s) / 2).scale(s))
}
