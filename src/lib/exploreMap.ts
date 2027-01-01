import { areaAt, CLOSEST, LAND, regionAt, type Box, type Point } from './explore'
import type { Kind, Place, Spot } from './explorePlaces'

type Lib = typeof import('./explorePlaces')

/** The map in the app's own colours, as iOS MapInk: [day, night]. */
const INK = {
  sea: ['#ddf4ff', '#17303f'], water: ['#84d8ff', '#2f86b3'], around: ['#f7f7f7', '#202f36'], aroundEdge: ['#e5e5e5', '#37464f'],
  land: ['#dcf7bd', '#2b4a34'], landEdge: ['#8fd64f', '#4f8f3a'], border: ['#b4e384', '#557f5a'], chosen: ['#ffe88a', '#75662a'], area: ['#ff8f85', '#a84a44'],
  name: ['#4b4b4b', '#f1f7fb'], regionName: ['#ad4309', '#ffab91'], areaName: ['#43800a', '#a5dd86'], waterName: ['#1278ad', '#84d8ff'], landName: ['#94600f', '#ffc56b'],
} as const

/** What part of the map is on screen: the map's point in its middle, and pixels to a kilometre. */
interface Camera { x: number; y: number; k: number }
/** Something chosen on the map, or let go: how far it has grown out of its place. */
interface Mark { place: Place; on: boolean; from: number; since: number }
interface Name { picture: HTMLCanvasElement; w: number; h: number }

const POP = 600
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const ease = (t: number) => t * t * (3 - 2 * t)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** From 0 to 1, a little past it and back, in about half a second. */
const pop = (ms: number) => ms <= 0 ? 0 : ms >= POP ? 1 : 1 - Math.exp(-ms / 100) * Math.cos(ms * 0.011)
const grownMark = (m: Mark, now: number) => m.on ? m.from + (1 - m.from) * pop(now - m.since) : m.from * (1 - ease(clamp((now - m.since) / 250, 0, 1)))

/** Where the card of what is chosen starts, below its point; on land it lies over it. */
const cardTop = (p: Place, h: number) => p.sort === 'region' || p.sort === 'area' ? -h / 2 : p.art ? 12 : 9
/** An i on a white button, in a square of 24: there is more to read. */
function drawInfo(c: CanvasRenderingContext2D, x: number, y: number) {
  const disc = (cx: number, cy: number, r: number, color: string) => { c.fillStyle = color; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill() }
  c.save()
  c.translate(x, y)
  disc(12, 13, 11, '#b5e5fd'); disc(12, 11, 11, '#fff'); disc(12, 5.9, 2, '#1cb0f6')
  c.strokeStyle = '#1cb0f6'; c.lineWidth = 2.9; c.lineCap = c.lineJoin = 'round'
  c.stroke(new Path2D('M9.7 10.8H12.1V16.8M9.5 16.8H14.7'))
  c.restore()
}

/** The last used are kept: a big picture takes some 150 KB. */
class Kept<T> {
  private map = new Map<string, T>()
  constructor(private limit: number) {}
  get(key: string) { const v = this.map.get(key); if (v) { this.map.delete(key); this.map.set(key, v) } return v }
  set(key: string, v: T) { this.map.set(key, v); if (this.map.size > this.limit) this.map.delete(this.map.keys().next().value!) }
  clear() { this.map.clear() }
}

/** Where the map was left, on this device only: sync and backups don't carry it. */
const read = (key: string) => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null } }
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private window or full: the map opens whole next time */ } }

/** Explore's map on a canvas: its camera and what moves it, what it shows, and what was chosen on it (iOS MapModel, MapScroll and MapCanvas). */
export class ExploreMap {
  /** Told when a landmark or an area is to be opened and when what is chosen changes. */
  onOpen: (p: Place) => void = () => {}
  onChoose: (p: Place | null) => void = () => {}
  kind: Kind | null = null
  /** Whether the areas inside the regions show. */
  areas = read('explore.areas') !== false

  private c: CanvasRenderingContext2D
  private lib?: Lib
  private cam: Camera = { x: 0, y: 0, k: 0 }
  private w = 0
  private h = 0
  private ratio = 1
  /** The scale of the whole country: the farthest zoom; and the one the places are arranged for. */
  private least = 0
  private floor = 0
  private spots: Spot[] = []
  private kinds = new Map<string, Spot>()
  private chosen: Place | null = null
  private marks: Mark[] = []
  /** When each place came onto the map. One that hasn't isn't drawn yet. */
  private born = new Map<string, number>()
  private coming: Spot[] = []
  private small = new Kept<HTMLCanvasElement>(600)
  private big = new Kept<HTMLCanvasElement>(240)
  private names = new Kept<Name>(1000)
  private dark = false
  private frame = 0
  /** Things on the map move on their own until then. */
  private end = 0
  private flight?: { from: Camera; to: Camera; start: number; time: number }
  private glide?: { vx: number; vy: number; at: number }
  private settling = 0
  private before: Place | null = null
  private arranging = 0
  /** What the mouse has come to, shown once it stays there a moment: on its way to a card it crosses other places. */
  private hovering?: { place: Place | null; timer: number }
  /** Picked in the list: the mouse, left anywhere, doesn't take it away before it has been there. */
  private held: Place | null = null
  private stop = new AbortController()

  constructor(private canvas: HTMLCanvasElement, /** Lies where nothing covers the map. */ private room: HTMLElement) {
    this.c = canvas.getContext('2d', { alpha: false })!
    const signal = this.stop.signal
    const resized = new ResizeObserver(() => this.resize())
    resized.observe(canvas)
    const themed = new MutationObserver(() => this.theme())
    themed.observe(document.documentElement, { attributeFilter: ['class'] })
    signal.addEventListener('abort', () => { resized.disconnect(); themed.disconnect() })
    this.listen(signal)
    this.theme()
    this.resize()
  }
  /** Once the places and the fonts are there. */
  show(lib: Lib) {
    this.lib = lib
    const kind = read('explore.kind')
    this.kind = lib.KINDS.includes(kind) ? kind : null
    this.arrange()
  }
  /** The names, measured and drawn anew: the font came late. */
  rename() { this.names.clear(); this.arrange() }
  destroy() {
    this.stop.abort()
    for (const t of [this.settling, this.arranging, this.hovering?.timer]) clearTimeout(t)
    cancelAnimationFrame(this.frame)
    // Left whole, it opens whole, in a window of any size.
    if (this.cam.k) write('explore.camera', this.cam.k <= this.least * 1.001 ? null : [this.cam.x, this.cam.y, this.cam.k])
  }

  /** Only landmarks of this kind; cities, regions and nature stay, to find one's way by. */
  setKind(kind: Kind | null) {
    if (kind === this.kind) return
    this.kind = kind
    write('explore.kind', kind)
    if (this.chosen?.kind && kind && this.chosen.kind !== kind) this.choose(null)
    this.arrange()
  }

  setAreas(on: boolean) {
    if (on === this.areas) return
    this.areas = on
    write('explore.areas', on ? null : false)
    this.unhover()
    if (!on && this.chosen?.sort === 'area') this.choose(null)
    this.arrange()
  }

  private arrange() {
    const { lib } = this
    if (!lib || !this.least) return
    this.floor = this.least
    this.spots = lib.arrange(lib.PLACES.filter((p) => (!p.kind || !this.kind || p.kind === this.kind) && (this.areas || p.sort !== 'area') && lib.named(p)), this.floor, (p) => this.measure(p))
    this.kinds = new Map(this.spots.map((s) => [s.place.id, s]))
    for (const id of [...this.born.keys()]) if (!this.kinds.has(id)) this.born.delete(id)
    // What is in sight comes first, the important before the rest.
    const fresh = this.spots.filter((s) => !this.born.has(s.place.id)), seen = (s: Spot) => this.visible(s.place, 0, 0)
    this.coming = [...fresh.filter(seen), ...fresh.filter((s) => !seen(s))]
    this.wake()
  }

  private theme() { this.dark = document.documentElement.classList.contains('dark'); this.wake() }

  // MARK: Camera

  private roomBox() {
    const r = this.room.getBoundingClientRect(), c = this.canvas.getBoundingClientRect()
    // The page may still be sliding in: only distances between the two count.
    return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }
  }
  private fit(box: Box, margin = 0): Camera {
    const r = this.roomBox()
    return this.on({ x: box.x + box.w / 2, y: box.y + box.h / 2 }, clamp(Math.min((r.w - 2 * margin) / box.w, (r.h - 2 * margin) / box.h), 0.01, CLOSEST))
  }
  /** With a point in the middle of what the bars leave in sight. */
  private on(p: Point, k: number): Camera {
    const r = this.roomBox()
    return { x: p.x - (r.x + r.w / 2 - this.w / 2) / k, y: p.y - (r.y + r.h / 2 - this.h / 2) / k, k }
  }
  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    const first = !this.w, kept = first ? read('explore.camera') : null
    const all = first ? !(Array.isArray(kept) && kept.length === 3 && kept.every(Number.isFinite) && kept[2] > 0) : this.cam.k <= this.least * 1.001
    this.w = w; this.h = h
    // Three pixels to a point look no better than two and a half here, and cost half as much again.
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5)
    if (ratio !== this.ratio) { this.ratio = ratio; this.small.clear(); this.big.clear(); this.names.clear() }
    this.canvas.width = Math.round(w * ratio); this.canvas.height = Math.round(h * ratio)
    this.least = this.fit(LAND.bounds).k
    this.flight = undefined
    // A turned or resized window keeps the same place in its middle, and the overview stays the overview.
    this.place(all ? this.fit(LAND.bounds) : first ? { x: kept[0], y: kept[1], k: kept[2] } : this.cam)
    // Now, or the cleared canvas would flash; the places once the window rests.
    this.draw(performance.now())
    clearTimeout(this.arranging)
    if (!first && this.lib && Math.abs(this.floor / this.least - 1) > 0.001) this.arranging = window.setTimeout(() => this.arrange(), 200)
  }
  /** The country never leaves the screen: its edge stops in the middle. */
  private place(c: Camera) {
    const b = LAND.bounds
    this.cam = { x: clamp(c.x, b.x, b.x + b.w), y: clamp(c.y, b.y, b.y + b.h), k: clamp(c.k, this.least, CLOSEST) }
    this.wake()
  }
  private screen(p: Point): Point { return { x: (p.x - this.cam.x) * this.cam.k + this.w / 2, y: (p.y - this.cam.y) * this.cam.k + this.h / 2 } }
  private world(p: Point): Point { return { x: this.cam.x + (p.x - this.w / 2) / this.cam.k, y: this.cam.y + (p.y - this.h / 2) / this.cam.k } }
  /** Zoomed so that what is under `p` stays there. */
  private zoomed(c: Camera, k: number, p: Point): Camera {
    const to = clamp(k, this.least, CLOSEST)
    return { x: c.x + (p.x - this.w / 2) * (1 / c.k - 1 / to), y: c.y + (p.y - this.h / 2) * (1 / c.k - 1 / to), k: to }
  }
  private fly(to: Camera, time = 450) {
    this.glide = undefined
    if (still()) { this.flight = undefined; return this.place(to) }
    this.flight = { from: this.cam, to: { ...to, k: clamp(to.k, this.least, CLOSEST) }, start: performance.now(), time }
    this.wake()
  }
  /** One point of the screen stands still on the way, so a double tap zooms on what was tapped. */
  private flown(now: number) {
    const { from, to, start, time } = this.flight!, raw = clamp((now - start) / time, 0, 1), t = ease(raw)
    if (raw === 1) this.flight = undefined
    const k = from.k * (to.k / from.k) ** t
    const s = Math.abs(to.k / from.k - 1) < 0.001 ? t : (1 / from.k - 1 / k) / (1 / from.k - 1 / to.k)
    this.place({ x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s, k })
  }
  overview() { this.choose(null); this.fly(this.fit(LAND.bounds)) }
  private zoom(by: number, about: Point = { x: this.w / 2, y: this.h / 2 }) {
    const now = this.flight?.to ?? this.cam
    this.fly(this.zoomed(now, now.k * by, about))
  }
  private visible(p: Place, dx = 40, dy = 100) {
    const s = this.screen(p.at)
    return s.x >= dx && s.x <= this.w - dx && s.y >= dy && s.y <= this.h - dy
  }

  // MARK: Choosing

  choose(p: Place | null) {
    if (p === this.chosen) return
    this.chosen = p
    const now = performance.now(), calm = still(), from = this.marks.find((m) => m.place === p)
    const at = from ? grownMark(from, now) : 0
    this.marks = calm ? [] : this.marks.flatMap((m) => {
      const v = grownMark(m, now)
      return m.place === p || v <= 0 ? [] : m.on ? [{ place: m.place, on: false, from: v, since: now }] : [m]
    })
    if (p) this.marks.push({ place: p, on: true, from: at, since: calm ? now - POP : now })
    this.move()
    this.onChoose(p)
  }
  private move() { this.end = performance.now() + POP + 50; this.wake() }

  /** Where the card of what is chosen stands on the screen, if there is more to read about it. */
  private onCard(p: Point) {
    const c = this.chosen
    if (!c || !this.lib?.opens(c)) return false
    const { w, h } = this.name(c, true)!, at = this.screen(c.at)
    return Math.abs(p.x - at.x) <= w / 2 + 4 && Math.abs(p.y - at.y - cardTop(c, h) - h / 2) <= Math.max(h, 44) / 2
  }
  /** What is under a point: a place, or its land. */
  private under(p: Point): Place | null {
    // Once the areas' borders are there, an area; before, and where there are none, the region.
    const at = this.world(p), land = (this.areas && this.cam.k > 0.25 ? areaAt(at) : undefined) ?? regionAt(at)
    return this.hit(p) ?? this.lib?.PLACES.find((q) => q.id === land?.id) ?? null
  }
  private hover(p: Point) {
    const card = this.onCard(p), place = card ? this.chosen : this.under(p)
    this.canvas.style.cursor = card || this.hit(p) ? 'pointer' : 'grab'
    if (place === this.held) this.held = null
    if (this.held || place === this.hovering?.place) return
    this.unhover()
    if (place !== this.chosen) this.hovering = { place, timer: window.setTimeout(() => { this.hovering = undefined; this.choose(place) }, 100) }
  }
  private unhover() { clearTimeout(this.hovering?.timer); this.hovering = undefined }
  /** Tells about what is chosen. A phone's sheet would hide it in the lower half: it moves up to where it shows. */
  open() {
    const c = this.chosen
    if (!c || !this.lib?.opens(c)) return
    clearTimeout(this.settling); this.settling = 0
    this.onOpen(c)
    if (this.w >= 768 || this.screen(c.at).y <= this.h * 0.42) return
    const to = this.on(c.at, this.cam.k)
    this.fly({ ...to, y: to.y + this.h * 0.2 / to.k })
  }

  /** Marks what is under the finger at once; approaches it once no second tap can make it a zoom. */
  private tapped(p: Point, mouse: boolean) {
    if (this.onCard(p)) return this.open()
    if (this.settling) return
    this.before = this.chosen
    this.settling = window.setTimeout(() => {
      this.settling = 0
      const c = this.chosen
      if (c && !this.lib?.opens(c)) this.approach(c)
    }, 300)
    const hit = this.under(p)
    // A finger's second tap lets go; the mouse has chosen it by coming there.
    this.choose(hit === this.chosen && !mouse ? null : hit)
  }
  private twice(p: Point) {
    clearTimeout(this.settling); this.settling = 0
    this.choose(this.before)
    this.zoom(2.2, p)
  }
  /** The nearest of what is drawn under a finger. Regions are found by their name and their land; nature is scenery. */
  private hit(p: Point): Place | undefined {
    const { lib, floor, cam: { k } } = this
    let best: Place | undefined, least = Infinity
    if (lib) for (const s of this.spots) {
      if (s.place.sort === 'nature' || s.place.sort === 'area') continue
      const at = this.screen(s.place.at)
      if (Math.abs(at.x - p.x) > 200 || Math.abs(at.y - p.y) > 200) continue
      const picture = lib.pictureAt(s, k, floor), shows = (from: number) => lib.opacity(from, s.place.until, k, floor) > 0.4
      // Never less than a fingertip; a small one a little less, to leave some land to tap between them.
      const tip = picture?.whole === false ? 28 : 44
      for (const b of [shows(0) ? picture?.box : undefined, shows(s.labelFrom) ? s.label : undefined]) {
        if (!b) continue
        const dx = Math.abs(at.x + b.x + b.w / 2 - p.x), dy = Math.abs(at.y + b.y + b.h / 2 - p.y)
        if (dx > Math.max(b.w, tip) / 2 || dy > Math.max(b.h, tip) / 2) continue
        const far = Math.hypot(dx, dy) - (dx <= b.w / 2 && dy <= b.h / 2 ? 1000 : 0)
        if (far < least) { best = s.place; least = far }
      }
    }
    return best
  }
  /** Closer to a place, but never back out from where the map already is closer. */
  private approach(p: Place, time = 450, closer = 1.2) {
    if (p.sort === 'region') {
      const box = LAND.regions.find((r) => r.id === p.id)!.box, to = this.fit(box, 28)
      if (to.k > this.cam.k * 1.15 || !this.visible(p)) this.fly(to, time)
    } else if (this.cam.k < closer || !this.visible(p)) this.fly(this.on(p.at, Math.max(closer, this.cam.k)), time)
  }
  /** To what was picked in the list: there, and marked. */
  goTo(p: Place) {
    this.unhover()
    this.held = p
    this.choose(p)
    const time = 900
    const area = LAND.areas.find((a) => a.id === p.id)
    if (area) {
      const { x, y, w, h } = area.box
      // Whole, with some of the region round it.
      return this.fly(this.on({ x: x + w / 2, y: y + h / 2 }, 0.6 * this.fit(area.box, 28).k), time)
    }
    if (p.sort !== 'landmark') return this.approach(p, time, p.sort === 'city' ? 1.2 : 0.3)
    // Zoomed to where its picture and name show on their own.
    const s = this.kinds.get(p.id), from = s ? Math.max(s.pictureFrom, s.labelFrom) : 0
    const k = Math.min(CLOSEST, Math.max(0.5, from < Infinity ? from * 1.15 : 0))
    this.fly(this.on(p.at, k), time)
  }

  // MARK: Touch, mouse and keys

  private listen(signal: AbortSignal) {
    const el = this.canvas, down = new Map<number, Point>()
    let start: Point = { x: 0, y: 0 }, dragging = false, many = false, last: { t: number; p: Point }[] = [], tap: { t: number; p: Point } | null = null
    const at = (e: MouseEvent): Point => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
    const middle = () => { const [a, b] = [...down.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) } }
    const near = (t: { t: number; p: Point } | null, e: MouseEvent, p: Point) => !!t && e.timeStamp - t.t < 300 && Math.hypot(p.x - t.p.x, p.y - t.p.y) < 30

    el.addEventListener('pointerdown', (e) => {
      if (e.button || down.size > 1) return
      const p = at(e)
      el.setPointerCapture(e.pointerId)
      this.unhover(); this.held = null
      this.glide = undefined
      // The second of two taps goes on from where the first's zoom was heading.
      if (!near(tap, e, p)) this.flight = undefined
      down.set(e.pointerId, p)
      if (down.size === 1) { start = p; dragging = many = false; last = [{ t: e.timeStamp, p }] } else { many = true; this.flight = undefined }
    }, { signal })
    el.addEventListener('pointermove', (e) => {
      const p = at(e), was = down.get(e.pointerId)
      if (!was) { if (e.pointerType === 'mouse') this.hover(p); return }
      if (down.size === 2) {
        const a = middle(); down.set(e.pointerId, p); const b = middle()
        const c = this.zoomed(this.cam, this.cam.k * b.far / a.far, a)
        this.place({ ...c, x: c.x - (b.x - a.x) / c.k, y: c.y - (b.y - a.y) / c.k })
        return
      }
      if (!dragging && Math.hypot(p.x - start.x, p.y - start.y) < (e.pointerType === 'mouse' ? 4 : 8)) return
      if (!dragging) { dragging = true; this.flight = undefined; if (e.pointerType === 'mouse') el.style.cursor = 'grabbing' }
      down.set(e.pointerId, p)
      this.place({ ...this.cam, x: this.cam.x - (p.x - was.x) / this.cam.k, y: this.cam.y - (p.y - was.y) / this.cam.k })
      last = [...last.filter((l) => e.timeStamp - l.t < 80), { t: e.timeStamp, p }]
    }, { signal })
    const up = (e: PointerEvent) => {
      if (!down.delete(e.pointerId)) return
      const p = at(e)
      if (e.pointerType === 'mouse') el.style.cursor = this.onCard(p) || this.hit(p) ? 'pointer' : 'grab'
      // The finger left after a pinch goes on dragging from where it is, without a throw.
      if (down.size) { last = []; dragging = true; return }
      if (e.type === 'pointercancel') return
      if (!dragging && !many) {
        if (near(tap, e, p)) { tap = null; this.twice(p) } else { tap = { t: e.timeStamp, p }; this.tapped(p, e.pointerType === 'mouse') }
        return
      }
      const first = last[0], final = last[last.length - 1]
      if (many || !first || e.timeStamp - final.t > 60 || final.t - first.t < 8 || still()) return
      this.glide = { vx: (final.p.x - first.p.x) / (final.t - first.t), vy: (final.p.y - first.p.y) / (final.t - first.t), at: performance.now() }
      this.wake()
    }
    el.addEventListener('pointerleave', () => this.unhover(), { signal })
    el.addEventListener('pointerup', up, { signal })
    el.addEventListener('pointercancel', up, { signal })
    // The wheel zooms, as on maps everywhere; a trackpad's pinch arrives as a wheel with Ctrl, in smaller steps.
    el.addEventListener('wheel', (e) => {
      e.preventDefault()
      this.flight = this.glide = undefined
      const step = clamp(e.deltaY * (e.deltaMode ? 16 : 1), -100, 100)
      this.place(this.zoomed(this.cam, this.cam.k * Math.exp(-step * (e.ctrlKey ? 0.01 : 0.003)), at(e)))
    }, { passive: false, signal })
    el.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const go = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]
      if (go) { const c = this.flight?.to ?? this.cam; this.fly({ ...c, x: c.x + go[0] * 120 / c.k, y: c.y + go[1] * 120 / c.k }, 250) }
      else if (e.key === '+' || e.key === '=') this.zoom(2)
      else if (e.key === '-') this.zoom(0.5)
      else if (e.key === '0') this.overview()
      else if (e.key === 'Escape') this.choose(null)
      else if (e.key === 'Enter') this.open()
      else return
      e.preventDefault()
    }, { signal })
  }

  // MARK: Drawing

  private wake() { this.frame ||= requestAnimationFrame((now) => this.tick(now)) }
  private tick(now: number) {
    this.frame = 0
    if (this.flight) this.flown(now)
    if (this.glide) {
      const g = this.glide, dt = Math.min(50, Math.max(0, now - g.at)), slow = 0.998 ** dt
      this.place({ ...this.cam, x: this.cam.x - g.vx * dt / this.cam.k, y: this.cam.y - g.vy * dt / this.cam.k })
      this.glide = Math.hypot(g.vx, g.vy) * slow < 0.03 ? undefined : { vx: g.vx * slow, vy: g.vy * slow, at: now }
    }
    // The places come in a few to a frame.
    for (const s of this.coming.splice(0, 8)) { this.born.set(s.place.id, still() ? now - POP : now); this.end = now + POP + 50 }
    const more = this.draw(now)
    if (more || this.flight || this.glide || this.coming.length || now < this.end) this.wake()
  }

  /** Whether some pictures were put off to the next frame. */
  private draw(now: number) {
    const { c, cam, w, h, ratio, lib, floor } = this, k = cam.k, ink = (name: keyof typeof INK) => INK[name][this.dark ? 1 : 0]
    if (!k) return false
    const near = k > 0.14, detail = near ? LAND.close : LAND.whole
    const shown = (from: number, to: number) => clamp((k - from) / (to - from), 0, 1)
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.globalAlpha = 1
    c.fillStyle = ink('sea'); c.fillRect(0, 0, w, h)
    const over = (dy = 0) => c.setTransform(ratio * k, 0, 0, ratio * k, ratio * (w / 2 - cam.x * k), ratio * (h / 2 - cam.y * k + dy))
    over()
    c.lineCap = c.lineJoin = 'round'
    const stroke = (path: Path2D, color: string, width: number, alpha = 1) => {
      if (alpha <= 0) return
      c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = width / k; c.stroke(path); c.globalAlpha = 1
    }
    // Land stands on a darker lower edge, as the app's cards and buttons do.
    const raised = (path: Path2D, color: string, edge: string, by: number) => { over(by); c.fillStyle = edge; c.fill(path); over(); c.fillStyle = color; c.fill(path) }
    raised(LAND.around, ink('around'), ink('aroundEdge'), 3)
    raised(detail.land, ink('land'), ink('landEdge'), 5)
    const tint = (land: Path2D, color: string, much: number) => { c.globalAlpha = clamp(much, 0, 1); c.fillStyle = color; c.fill(land, 'evenodd'); c.globalAlpha = 1 }
    // A chosen region, or the one round a chosen area: together, so it stays lit from one of its areas to the next.
    const lands = this.marks.filter((m) => m.place.sort === 'region' || m.place.sort === 'area'), lit = new Map<string, number>()
    for (const m of lands) lit.set(m.place.region!, (lit.get(m.place.region!) ?? 0) + grownMark(m, now))
    for (const [id, much] of lit) tint(LAND.regions.find((r) => r.id === id)!.land, ink('chosen'), much)
    for (const m of lands) if (m.place.sort === 'area') tint(LAND.areas.find((a) => a.id === m.place.id)!.land, ink('area'), grownMark(m, now))
    if (this.areas) stroke(LAND.inner, ink('border'), 1.2, shown(0.18, 0.32))
    // The regions' borders are faint from afar, and under the rivers many of them follow.
    stroke(detail.borders, ink('border'), 1.2, 0.35 + 0.65 * shown(0.09, 0.18))
    // Stronger once there are borders inside them too.
    stroke(detail.borders, ink('landEdge'), 1.6, shown(0.18, 0.32))
    // From close by, about as wide as such rivers are, in kilometres.
    stroke(detail.brooks, ink('water'), Math.max(1, 0.35 * k), shown(0.22, 0.4))
    stroke(detail.streams, ink('water'), Math.max(1.2, 0.4 * k), shown(0.12, 0.2))
    stroke(detail.rivers, ink('water'), Math.max(near ? 2 : 1.4, 0.6 * k))
    c.fillStyle = ink('water'); c.fill(LAND.lakes)
    stroke(detail.coast, ink('landEdge'), 2)
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (!lib || !floor) return false

    // Pictures and names keep their size, so they are drawn on the screen and not on the land. Those not drawn before are made
    // a few to a frame: until then the small one stands in, or the name waits.
    const made = performance.now(), late = () => performance.now() - made > 6
    let more = false
    const put = (make: () => HTMLCanvasElement | undefined, b: Box, p: Point, alpha: number) => {
      const x = p.x + b.x, y = p.y + b.y
      if (alpha <= 0 || b.w <= 0 || x > w || y > h || x + b.w < 0 || y + b.h < 0) return
      const picture = make()
      if (!picture) { more = true; return }
      c.globalAlpha = Math.min(1, alpha); c.drawImage(picture, x, y, b.w, b.h); c.globalAlpha = 1
    }
    const art = (id: string, size: number) => {
      const tiny = size <= 26, px = Math.ceil((tiny ? 26 : size) * ratio), kept = tiny ? this.small : this.big, key = `${id} ${px}`
      const had = kept.get(key)
      if (had) return had
      if (late()) { more = true; return tiny ? undefined : this.small.get(`${id} ${Math.ceil(26 * ratio)}`) }
      const picture = document.createElement('canvas')
      picture.width = picture.height = px
      lib.drawArt(picture.getContext('2d')!, id, px)
      kept.set(key, picture)
      return picture
    }
    const dot = (s: number, p: Point, alpha: number) => {
      if (alpha <= 0 || s <= 0 || p.x < -s || p.y < -s || p.x > w + s || p.y > h + s) return
      c.globalAlpha = Math.min(1, alpha)
      c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, s / 2, 0, 7); c.fill()
      if (s > 3.6) { c.fillStyle = '#1cb0f6'; c.beginPath(); c.arc(p.x, p.y, s / 2 - 1.8, 0, 7); c.fill() }
      c.globalAlpha = 1
    }
    const come = (p: Place) => { const t = this.born.get(p.id); return t === undefined ? 0 : pop(now - t) }
    const { pictureAt, opacity, scaled, pictureSize } = lib
    const paint = (s: Spot, box: Box) => {
      const p = this.screen(s.place.at), v = come(s.place), there = opacity(0, s.place.until, k, floor)
      if (s.place.sort === 'city') return dot(box.w * v, p, there)
      put(() => art(s.place.art!, box.w <= 26 ? 26 : s.picture!.w), scaled(box, v), p, s.place.sort === 'nature' ? opacity(s.pictureFrom, s.place.until, k, floor) : there)
    }
    const marked = new Map(this.marks.map((m) => [m.place, grownMark(m, now)]))
    // The most important last, on top; the small ones over them all, or the big would hide them; then the names.
    const small: [Spot, Box][] = []
    for (let i = this.spots.length - 1; i >= 0; i--) {
      const s = this.spots[i], picture = (marked.get(s.place) ?? 0) > 0 ? undefined : pictureAt(s, k, floor)
      if (picture && (picture.whole || s.place.sort === 'city')) paint(s, picture.box); else if (picture) small.push([s, picture.box])
    }
    for (const [s, box] of small) paint(s, box)
    for (let i = this.spots.length - 1; i >= 0; i--) {
      const s = this.spots[i], alpha = opacity(s.labelFrom, s.place.until, k, floor) * Math.min(1, come(s.place)) * (1 - clamp(marked.get(s.place) ?? 0, 0, 1))
      put(() => this.name(s.place, false, late())?.picture, s.label, this.screen(s.place.at), alpha)
    }
    // What was chosen is there at any zoom: it grows out of what stood there, its name on a pill, and shrinks back into it.
    for (const [chosen, v] of marked) {
      if (v <= 0) continue
      const p = this.screen(chosen.at), s = this.kinds.get(chosen.id), was = (s && pictureAt(s, k, floor)?.box.w) ?? 0
      if (chosen.sort === 'city') dot(was + (12 - was) * v, p, 1)
      if (chosen.art) {
        const full = pictureSize(chosen, floor), size = was + (1.25 * full - was) * v
        put(() => art(chosen.art!, 1.25 * full), { x: -size / 2, y: -size * 88 / 96, w: size, h: size }, p, 1)
      }
      const name = this.name(chosen, true)!
      put(() => name.picture, scaled({ x: -name.w / 2, y: cardTop(chosen, name.h), w: name.w, h: name.h }, v), p, v * 1.5)
    }
    return more
  }

  /** Chinese over Vietnamese. */
  private lines(p: Place) {
    const nature = p.sort === 'nature' || p.sort === 'area'
    return [[p.zh, `${p.sort === 'region' ? 16 : nature ? 12.5 : 14.5}px "Explore Han", "KaiTi", serif`], [p.vi, `800 ${nature ? 9.5 : 10.5}px Nunito, sans-serif`]].map(([text, font]) => {
      this.c.font = font
      const m = this.c.measureText(text)
      return { text, font, w: m.width, up: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent }
    })
  }
  private measure(p: Place, lines = this.lines(p), padX = 2, padY = 1) {
    return { w: Math.ceil(Math.max(lines[0].w, lines[1].w) + 2 * padX), h: Math.ceil(lines[0].h + lines[1].h - 2 + 2 * padY) }
  }
  /** Drawn once and kept: laying out text for every frame of a drag is slow. */
  private name(p: Place, chosen: boolean, late = false): Name | undefined {
    const key = `${p.id} ${this.dark} ${chosen}`, had = this.names.get(key)
    if (had || late) return had
    const lines = this.lines(p), padY = chosen ? 5.5 : 1, { w: text, h } = this.measure(p, lines, chosen ? 10 : 2, padY)
    const more = chosen && this.lib?.opens(p), w = text + (more ? 30 : 0)
    const picture = document.createElement('canvas'), c = picture.getContext('2d')!, ink = (name: keyof typeof INK) => INK[name][this.dark ? 1 : 0]
    picture.width = Math.ceil(w * this.ratio); picture.height = Math.ceil(h * this.ratio)
    c.scale(this.ratio, this.ratio)
    if (chosen) {
      // On its darker edge, as a button.
      for (const [color, y] of [['#1899d6', 3], ['#1cb0f6', 0]] as const) { c.fillStyle = color; c.beginPath(); c.roundRect(0, y, w, h - 3, 12); c.fill() }
    }
    if (more) drawInfo(c, text - 2, (h - 3 - 24) / 2)
    c.textAlign = 'center'
    c.fillStyle = chosen ? '#fff' : ink(p.sort === 'region' ? 'regionName' : p.sort === 'area' ? 'areaName' : p.sort !== 'nature' ? 'name' : p.art ? 'landName' : 'waterName')
    let y = padY - (chosen ? 1.5 : 0)
    for (const l of lines) { c.font = l.font; c.fillText(l.text, text / 2, y + l.up); y += l.h - 2 }
    const made = { picture, w, h }
    this.names.set(key, made)
    return made
  }
}
