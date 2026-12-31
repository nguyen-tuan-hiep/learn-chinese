import placesFile from '@/data/explore/places.json?raw'
import artFile from '@/data/explore/art.json?raw'
import { LAND, project, regionAt, type Box, type Point } from './explore'

export const KINDS = ['regions', 'history', 'nature', 'cities', 'food', 'culture', 'wildlife'] as const
export type Kind = typeof KINDS[number]
type Sort = 'landmark' | 'city' | 'region' | 'nature'

export interface Place {
  id: string; sort: Sort; zh: string; pinyin: string; en: string; vi: string
  at: Point
  /** The camera's scale it shows from; 0 for always. Neighbours can hold it back longer (see `arrange`). */
  from: number
  /** The scale it is gone by: inside a city its dot means nothing, and one picture can't stand for a range of mountains. */
  until: number
  region?: string
  kind?: Kind
  art?: string
  /** Found all over an area: the map shows it at one spot of it only. */
  wide?: boolean
  text: string
  /** Titles of English Wikipedia articles, or addresses. */
  sources: string[]
}

interface Names { zh: string; pinyin: string; en: string; vi: string }
interface PlacesFile {
  landmarks: (Names & { id: string; kind: Kind; at?: number[]; region?: string; from: number; wide?: boolean; text: string; sources: string[] })[]
  cities: (Names & { at: number[]; from: number })[]
  nature: (Names & { at: number[]; from: number; art?: string })[]
  pinyin: Record<string, string>
}

const file: PlacesFile = JSON.parse(placesFile)
export const PLACES: Place[] = [
  // One that stands for a whole region goes where the region's name does.
  ...file.landmarks.map((l): Place => {
    const at = l.at ? project(l.at[0], l.at[1]) : LAND.regions.find((r) => r.id === l.region)!.at
    return { ...l, sort: 'landmark', at, until: Infinity, region: regionAt(at)?.id, art: l.id }
  }),
  ...file.cities.map((c): Place => {
    const at = project(c.at[0], c.at[1])
    return { ...c, id: `city ${c.en}`, sort: 'city', at, until: 5, region: regionAt(at)?.id, text: '', sources: [] }
  }),
  ...LAND.regions.map(({ id, zh, en, vi, at }): Place => ({ id, sort: 'region', zh, pinyin: file.pinyin[id] ?? '', en, vi, at, from: 0.11, until: Infinity, region: id, text: '', sources: [] })),
  ...file.nature.map((n): Place => ({ ...n, id: `nature ${n.en}`, sort: 'nature', at: project(n.at[0], n.at[1]), until: n.art ? 1.6 : Infinity, text: '', sources: [] })),
]
const byId = new Map(PLACES.map((p) => [p.id, p]))
export const regionOf = (p: Place) => p.region ? byId.get(p.region) : undefined
/** Cities and scenery that aren't landmarks are listed with the landmarks of their kind. */
export const belongs = (p: Place, k: Kind) => p.kind === k || (k === 'cities' && p.sort === 'city') || (k === 'nature' && p.sort === 'nature') || (k === 'regions' && p.sort === 'region')

// MARK: Search

/** "Běi Jīng", "bắc kinh" and "bac kinh" are the same to a search. */
const plain = (s: string) => s.normalize('NFKD').replace(/đ/gi, 'd').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const names = new Map(PLACES.map((p) => [p, [p.zh, p.pinyin, p.en, p.vi].map(plain)]))

/** Best first: a name that starts with `query`, one that holds it, and then what lies in a region of that name. */
export function searchPlaces(query: string): Place[] {
  const q = plain(query)
  if (!q) return query.trim() ? [] : PLACES
  const rank = (p: Place) => {
    const own = names.get(p)!, r = regionOf(p)
    return own.includes(q) ? 0 : own.some((n) => n.startsWith(q)) ? 1 : own.some((n) => n.includes(q)) ? 2 : r && names.get(r)!.some((n) => n.startsWith(q)) ? 3 : 4
  }
  return PLACES.map((p) => ({ p, rank: rank(p) })).filter((h) => h.rank < 4).sort((a, b) => a.rank - b.rank).map((h) => h.p)
}

// MARK: Which pictures and names show at which zoom

/**
 * So none cover each other. Names keep their size on screen and pictures grow more slowly than the map, so two of them can
 * only part as it grows: each gets one scale to show from, found once, the important first.
 */
export interface Spot { place: Place; picture?: Box; label: Box; pictureFrom: number; labelFrom: number }
/** The closest zoom, in pixels to a kilometre. */
export const CLOSEST = 40
/** Pictures are this much bigger from five times closer in. */
export const GROWTH = 1.35
/** At the farthest zoom, `floor`. Smaller on a phone, where the whole country is some 380 pixels wide. */
export const pictureSize = (p: Place, floor: number) => (p.sort === 'landmark' ? 1 : 0.6) * (floor < 0.1 ? 54 : 70)
export const grown = (k: number, floor: number) => 1 + (GROWTH - 1) * Math.min(1, Math.max(0, Math.log(k / floor) / Math.log(5)))
/** About the origin: a picture's foot. */
export const scaled = (b: Box, k: number): Box => ({ x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k })

/**
 * What a picture is drawn in at a zoom. A landmark or a city is never gone for want of room: until its picture parts from its
 * neighbours it stands there small, and grows as the zoom gets to `pictureFrom`. Whole from a tenth past it.
 */
export function pictureAt(s: Spot, k: number, floor: number): { box: Box; whole: boolean } | undefined {
  if (!s.picture) return
  const city = s.place.sort === 'city', full = city ? s.picture : scaled(s.picture, grown(k, floor))
  if (s.place.sort === 'nature' || s.pictureFrom <= floor * 1.001) return { box: full, whole: true }
  const t = Math.min(1, Math.max(0, (k / s.pictureFrom - 0.7) / 0.4)), small = city ? 5 : floor < 0.1 ? 15 : 20
  return { box: scaled(s.picture, (small + (full.w - small) * t * t * (3 - 2 * t)) / s.picture.w), whole: t === 1 }
}

/** Two boxes, scaled by `sa` and `sb`, whose points are (dx, dy) kilometres apart: the scale past which they no longer meet; 0 if they never do. */
function parting(dx: number, dy: number, a: Box, sa: number, b: Box, sb: number) {
  let low = 0, high = Infinity
  // The scales at which they overlap along each axis: |k·d + o| < w.
  for (let axis = 0; axis < 2; axis++) {
    const d = axis ? dy : dx
    const o = axis ? (a.y + a.h / 2) * sa - (b.y + b.h / 2) * sb : (a.x + a.w / 2) * sa - (b.x + b.w / 2) * sb
    const w = axis ? (a.h * sa + b.h * sb) / 2 : (a.w * sa + b.w * sb) / 2
    if (Math.abs(d) < 1e-9) { if (Math.abs(o) >= w) return 0; continue }
    const e = (-w - o) / d, f = (w - o) / d
    low = Math.max(low, Math.min(e, f)); high = Math.min(high, Math.max(e, f))
  }
  return high > low ? high : 0
}

const ORDER: Record<Sort, number> = { landmark: 0, city: 1, region: 2, nature: 3 }

/** `floor` is the farthest zoom; `size` a name's. */
export function arrange(places: Place[], floor: number, size: (p: Place) => { w: number; h: number }): Spot[] {
  const taken: { at: Point; box: Box; grows: boolean; from: number; until: number }[] = []
  /** The scale from which `box` stays clear of all that is placed. */
  const clear = (p: Place, box: Box, grows: boolean, from: number) => {
    let k = Math.max(from, floor)
    for (const t of taken) {
      const dx = p.at.x - t.at.x, dy = p.at.y - t.at.y
      // Full grown they part at `end`; smaller, a little earlier.
      let end = parting(dx, dy, box, grows ? GROWTH : 1, t.box, t.grows ? GROWTH : 1)
      if (end <= k || end <= t.from) continue
      if ((grows || t.grows) && end < Infinity) {
        while (end > floor) {
          const at = end / 1.03, g = grown(at, floor), a = grows ? g : 1, b = t.grows ? g : 1
          const x = box.x * a + dx * at, y = box.y * a + dy * at
          if (x < (t.box.x + t.box.w) * b && x + box.w * a > t.box.x * b && y < (t.box.y + t.box.h) * b && y + box.h * a > t.box.y * b) break
          end = at
        }
      }
      end = Math.min(t.until, end)
      if (end > k && end > t.from) k = end
    }
    return k
  }
  const sorted = [...places].sort((a, b) => a.from - b.from || ORDER[a.sort] - ORDER[b.sort])
  const pictures = new Map<Place, { box: Box; from: number }>(), labels = new Map<Place, { box: Box; from: number }>()
  const addPicture = (p: Place) => {
    const s = pictureSize(p, floor), grows = p.sort !== 'city'
    const box = p.sort === 'city' ? { x: -4, y: -4, w: 8, h: 8 } : p.art ? { x: -s / 2, y: -s * 88 / 96, w: s, h: s } : undefined
    if (!box) return
    const from = clear(p, box, grows, p.from)
    pictures.set(p, { box, from })
    if (from < Infinity) taken.push({ at: p.at, box, grows, from, until: p.until })
  }
  const addLabel = (p: Place) => {
    const { w, h } = size(p), box = (x: number, y: number): Box => ({ x: x - w / 2, y: y - h / 2, w, h })
    // Under a picture, clear of its foot full grown; beside a dot; a region's about its middle.
    const choices = p.sort === 'landmark' ? [box(0, 8 + h / 2)]
      : p.sort === 'city' ? [box(7 + w / 2, 0), box(-7 - w / 2, 0), box(0, 6 + h / 2), box(0, -6 - h / 2)]
      : p.sort === 'region' ? [box(0, 0), box(0, 34), box(0, -34), box(44, 0), box(-44, 0)]
      : p.art ? [box(0, 5 + h / 2)] : [box(0, 12), box(0, -12)]
    // The first place that is nearly as early as the best.
    const ends = choices.map((b) => clear(p, b, false, pictures.get(p)?.from ?? p.from)), best = Math.min(...ends)
    const i = ends.findIndex((e) => e <= best * 1.1)
    labels.set(p, { box: choices[i], from: ends[i] })
    if (ends[i] < Infinity) taken.push({ at: p.at, box: choices[i], grows: false, from: ends[i], until: p.until })
  }
  // The famous sights and big cities with their names, then the other pictures, then the other names.
  const early = sorted.filter((p) => p.from === 0 && p.sort !== 'nature'), late = sorted.filter((p) => p.from !== 0 && p.sort !== 'nature')
  for (const group of [early, late]) { group.forEach(addPicture); group.forEach(addLabel) }
  for (const p of sorted) if (p.sort === 'nature') { addPicture(p); addLabel(p) }
  return sorted.map((place) => {
    const picture = pictures.get(place), label = labels.get(place)!
    return { place, picture: picture?.box, pictureFrom: picture?.from ?? Infinity, label: label.box, labelFrom: label.from }
  })
}

/** Comes in over the first bit of zoom past `from`; there at once at the farthest zoom. */
export function opacity(from: number, until: number, k: number, floor: number) {
  const out = until < Infinity ? Math.min(1, Math.max(0, (1 - k / until) / 0.3)) : 1
  return out * (from <= floor * 1.001 ? 1 : Math.min(1, Math.max(0, (k / from - 1) / 0.12)))
}

// MARK: Pictures

/** [path, colour, line width or 0 to fill, matrix or 0, [lit colour, dx, dy] or 0, clips or 0, opacity]; see scripts/explore-art.swift. */
type Matrix = [number, number, number, number, number, number]
type Stroke = [string, number, number?, (Matrix | 0)?, ([number, number, number] | 0)?, ([string, Matrix | 0][] | 0)?, number?]
const ART: Record<string, Stroke[]> = JSON.parse(artFile)
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`

/** A picture as an SVG image's address, for the page: sharp however far the page is zoomed. The map draws its own (drawArt). */
export function artImage(id: string) {
  let clips = 0
  const clip = (d: string, m: Matrix | 0 | undefined, inside: string) =>
    `<clipPath id="c${++clips}"><path d="${d}"${m ? ` transform="matrix(${m})"` : ''}/></clipPath><g clip-path="url(#c${clips})">${inside}</g>`
  const body = ART[id].map(([d, color, width, matrix, lit, within, alpha]) => {
    const seen = alpha ? ` opacity="${alpha}"` : ''
    let s = `<path d="${d}"${seen} ${width ? `fill="none" stroke="${hex(color)}" stroke-width="${width}"` : `fill="${hex(color)}"`}/>`
    if (lit) s += clip(d, 0, `<path d="${d}"${seen} fill="${hex(lit[0])}" transform="translate(${-lit[1]} ${-lit[2]})"/>`)
    if (matrix) s = `<g transform="matrix(${matrix})">${s}</g>`
    return (within || []).reduce((inside, [shape, m]) => clip(shape, m, inside), s)
  }).join('')
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`)}`
}

/** Draws a picture `size` wide with its corner at the context's origin. */
export function drawArt(c: CanvasRenderingContext2D, id: string, size: number) {
  c.save()
  c.scale(size / 96, size / 96)
  c.lineCap = c.lineJoin = 'round'
  for (const [d, color, width, matrix, lit, clips, alpha] of ART[id]) {
    c.save()
    for (const [shape, m] of clips || []) {
      const path = new Path2D()
      path.addPath(new Path2D(shape), m ? new DOMMatrix(m) : undefined)
      c.clip(path)
    }
    if (matrix) c.transform(...matrix)
    if (alpha) c.globalAlpha *= alpha
    const path = new Path2D(d)
    if (width) { c.strokeStyle = hex(color); c.lineWidth = width; c.stroke(path) } else { c.fillStyle = hex(color); c.fill(path) }
    // Lit from the upper left, the shade left along the right and the bottom.
    if (lit) { c.clip(path); c.translate(-lit[1], -lit[2]); c.fillStyle = hex(lit[0]); c.fill(path) }
    c.restore()
  }
  c.restore()
}

if (import.meta.env.DEV) {
  const first = (q: string) => searchPlaces(q)[0]?.id
  for (const q of ['故宫', 'gugong', 'Gù Gōng', 'tu cam thanh', 'Forbidden']) console.assert(first(q) === 'forbiddenCity', `search: ${q}`)
  console.assert(searchPlaces('tứ xuyên').some((p) => p.id === 'jiuzhaigou') && !searchPlaces('zzz').length && !searchPlaces('?!').length, 'search by region; no match')
  console.assert(new Set(PLACES.map((p) => p.id)).size === PLACES.length && PLACES.every((p) => p.sort === 'nature' || p.region), 'ids are unique; places are in regions')
  console.assert(PLACES.every((p) => KINDS.filter((k) => belongs(p, k)).length === 1), 'everything is in one group: they add up to All')
  console.assert(PLACES.every((p) => !p.art || ART[p.art]), 'every picture is drawn')
  for (const floor of [0.07, 0.17]) {
    const spots = arrange(PLACES, floor, (p) => ({ w: Math.max(p.zh.length * 14, p.vi.length * 6), h: 28 }))
    for (const k of [floor, 0.5, 2]) {
      const boxes = spots.flatMap((s) => k >= s.place.until ? [] : [
        ...s.picture && s.pictureFrom <= k ? [{ id: s.place.id, at: s.place.at, b: s.place.sort === 'city' ? s.picture : scaled(s.picture, grown(k, floor)) }] : [],
        ...s.labelFrom <= k ? [{ id: s.place.id, at: s.place.at, b: s.label }] : [],
      ]).map(({ id, at, b }) => ({ id, x: at.x * k + b.x + 0.01, y: at.y * k + b.y + 0.01, w: b.w - 0.02, h: b.h - 0.02 }))
      boxes.forEach((a, i) => { for (let j = i + 1; j < boxes.length; j++) {
        const b = boxes[j]
        if (a.id !== b.id && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) console.assert(false, `${a.id} and ${b.id} meet at ${k}`)
      } })
    }
  }
}
