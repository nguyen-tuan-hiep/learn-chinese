import placesFile from '@/data/explore/places.json?raw'
import artFile from '@/data/explore/art.json?raw'
import { areaAt, CLOSEST, holds, LAND, project, regionAt, type Box, type Point } from './explore'

/** What the map can show or hide. Everything is in one of them. */
export const KINDS = ['regions', 'areas', 'history', 'nature', 'cities', 'food', 'culture', 'wildlife'] as const
export type Kind = typeof KINDS[number]
type Sort = 'landmark' | 'city' | 'region' | 'nature' | 'area'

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
  /** An area's: city, autonomous, prefecture, league, county or forest. */
  type?: string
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

/** Closer, a region is wider than the screen: its name leaves the room to what is in it. */
const REGION_UNTIL = 2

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
  ...LAND.regions.map(({ id, zh, en, vi, at }): Place => ({ id, sort: 'region', zh, pinyin: file.pinyin[id] ?? '', en, vi, at, from: 0, until: REGION_UNTIL, region: id, text: '', sources: [] })),
  ...file.nature.map((n): Place => ({ ...n, id: `nature ${n.en}`, sort: 'nature', at: project(n.at[0], n.at[1]), until: n.art ? 1.6 : Infinity, text: '', sources: [] })),
  ...LAND.areas.map(({ id, region, zh, pinyin, en, vi, type, at }): Place => ({ id, sort: 'area', zh, pinyin, en, vi, at, from: 0.3, until: Infinity, region, type, text: '', sources: ['https://data.humdata.org/dataset/cod-ab-chn'] })),
]
const byId = new Map(PLACES.map((p) => [p.id, p]))
export const regionOf = (p: Place) => p.region ? byId.get(p.region) : undefined
/** Whether a sheet tells about it. */
export const opens = (p: Place) => p.sort === 'landmark' || p.sort === 'area'
/** The sights in an area. What is found all over stands at one spot of it only, so it isn't any area's. */
export function inside(area: Place) {
  const shape = LAND.areas.find((a) => a.id === area.id)
  return shape ? PLACES.filter((p) => p.sort === 'landmark' && p.region === area.region && !p.wide && holds(shape, p.at)) : []
}
/** An area called as its city is named by the city. */
const cities = new Set(PLACES.flatMap((p) => p.sort === 'city' ? [`${p.region} ${p.zh}`] : []))
const named = (p: Place) => p.sort !== 'area' || !cities.has(`${p.region} ${p.zh}`)
/** Cities and scenery that aren't landmarks are with the landmarks of their kind. */
export const groupOf = (p: Place): Kind => p.kind ?? (p.sort === 'city' ? 'cities' : p.sort === 'area' ? 'areas' : p.sort === 'region' ? 'regions' : 'nature')
/** What the map shows with some groups hidden. Without the cities, the areas called as they are keep their names. */
export const shown = (hidden: ReadonlySet<Kind>) => PLACES.filter((p) => !hidden.has(groupOf(p)) && (hidden.has('cities') || named(p)))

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
 * So none cover each other. Names keep their size on screen: each gets one scale to show from. A picture is as big as
 * it fits at every zoom, whichever it is, and never shrinks as the map grows. All is found once. `picture` is its full
 * size, `sizes` how wide it is at each step; it is big enough for its name from `pictureFrom`, and scenery shows from there.
 */
export interface Spot { place: Place; picture?: Box; label: Box; pictureFrom: number; labelFrom: number; sizes: number[] }
/** Sizes are found for scales this much apart. */
const STEP = 1.06
/** Wherever there is room for it. `floor` is the farthest zoom. Smaller on a phone, where the whole country is some 380 pixels wide. */
export const pictureSize = (p: Place, floor: number) => (p.sort === 'landmark' ? 1 : 0.6) * (floor < 0.1 ? 73 : 94)
/** Where there is no room. */
const smallest = (p: Place, floor: number) => p.sort === 'city' ? 5 : floor < 0.1 ? 15 : 20
/** About the origin: a picture's foot. */
export const scaled = (b: Box, k: number): Box => ({ x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k })

/**
 * What a picture is drawn in at a zoom. A landmark or a city isn't gone for want of room among the others: it stands there
 * small, and may be covered until it isn't (`whole`). Only under a region's name it is gone, 0 wide.
 */
export function pictureAt(s: Spot, k: number, floor: number): { box: Box; whole: boolean } | undefined {
  if (!s.picture) return
  const i = Math.floor(Math.min(s.sizes.length - 2, Math.max(0, Math.log(k / floor) / Math.log(STEP))))
  const t = Math.min(1, Math.max(0, (k / (floor * STEP ** i) - 1) / (STEP - 1))), size = s.sizes[i] + (s.sizes[i + 1] - s.sizes[i]) * t
  return { box: scaled(s.picture, size / s.picture.w), whole: s.place.sort === 'nature' || size > smallest(s.place, floor) + 0.01 }
}

const ORDER: Record<Sort, number> = { landmark: 0, city: 1, region: 2, nature: 3, area: 4 }

/** `floor` is the farthest zoom; `size` a name's. */
export function arrange(places: Place[], floor: number, size: (p: Place) => { w: number; h: number }): Spot[] {
  const scales = [floor]
  while (scales[scales.length - 1] < CLOSEST) scales.push(scales[scales.length - 1] * STEP)
  const steps = scales.length
  /** What is drawn from the step `there` on: a name, or a picture a pixel wide and its sizes. */
  const taken: { place: Place; box: Box; sizes?: number[]; reach: number; there: number }[] = []
  const reach = (b: Box) => Math.max(-b.x, b.x + b.w, -b.y, b.y + b.h)
  const first = (from: number) => { const i = scales.findIndex((k) => k >= from * 0.999); return i < 0 ? steps : i }
  /** The steps at which two that reach `far` together may meet: for most pairs, few. */
  const near = (dx: number, dy: number, far: number, until: number) =>
    Math.max(0, Math.min(steps, Math.ceil(Math.log(Math.min(until, far / Math.max(Math.abs(dx), Math.abs(dy), 1e-9)) / floor) / Math.log(STEP))))
  /** The step from which a box stays clear of all that is placed. */
  const clear = (p: Place, box: Box, from: number) => {
    const far = reach(box)
    for (const t of taken) {
      if (t.place === p) continue
      const dx = t.place.at.x - p.at.x, dy = t.place.at.y - p.at.y
      // Out of each other's reach already: most pairs.
      if (from >= steps || Math.max(Math.abs(dx), Math.abs(dy)) * scales[from] >= far + t.reach) continue
      for (let i = near(dx, dy, far + t.reach, t.place.until) - 1; i >= Math.max(from, t.there); i--) {
        const k = scales[i], z = t.sizes ? t.sizes[i] : 1, x = dx * k + t.box.x * z, y = dy * k + t.box.y * z
        if (x < box.x + box.w && x + t.box.w * z > box.x && y < box.y + box.h && y + t.box.h * z > box.y) { from = i + 1; break }
      }
    }
    return from
  }
  const sorted = [...places].sort((a, b) => a.from - b.from || ORDER[a.sort] - ORDER[b.sort])
  const pictures = new Map<Place, { box: Box; from: number; sizes: number[] }>(), labels = new Map<Place, { box: Box; from: number }>()
  /** A picture a pixel wide. */
  const box: Box = { x: -0.5, y: -88 / 96, w: 1, h: 1 }
  /**
   * From the farthest zoom in, step by step: all grow together, a level at a time, each until it meets another, and keep what
   * they have. So where it is crowded all are small, and only the smallest cover each other. The regions' names were there
   * first: none grows into one, and those under one are gone.
   */
  const growPictures = (all: Place[]) => {
    if (!all.length) return
    const n = all.length, full = pictureSize(all[0], floor), small = smallest(all[0], floor)
    const now = all.map((): number => small), levels = [full]
    while (levels[0] > small * 1.2) levels.unshift(levels[0] / 1.2)
    const sizes = all.map((): number[] => []), next: { j: number; dx: number; dy: number; end: number }[][] = all.map(() => [])
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = all[j].at.x - all[i].at.x, dy = all[j].at.y - all[i].at.y, far = full * 2
      if (Math.max(Math.abs(dx), Math.abs(dy)) * floor >= far) continue
      const end = near(dx, dy, far, Infinity)
      next[i].push({ j, dx, dy, end }); next[j].push({ j: i, dx: -dx, dy: -dy, end })
    }
    /** How wide each can be for the names, now and closer in, and whether it is under one. */
    const most = all.map(() => scales.map(() => full)), under = all.map(() => scales.map(() => false))
    all.forEach((p, i) => { for (const t of taken) {
      const dx = t.place.at.x - p.at.x, dy = t.place.at.y - p.at.y, gap = 3
      let least = full
      for (let s = near(dx, dy, full + t.reach + gap, t.place.until) - 1; s >= 0; s--) {
        if (s >= t.there) {
          const x = dx * scales[s] + t.box.x - gap, y = dy * scales[s] + t.box.y - gap
          const room = Math.max(x / (box.x + 1), (x + t.box.w + gap * 2) / box.x, y / (box.y + 1), (y + t.box.h + gap * 2) / box.y)
          if (room < small) under[i][s] = true
          least = Math.min(least, room)
        }
        most[i][s] = Math.min(most[i][s], least)
      }
    } })
    /** How wide one can be before it meets another, `z` wide, on one of its four sides. */
    const side = (a: number, dx: number, dy: number, k: number, z: number) =>
      a === 0 ? (dx * k + box.x * z) / (box.x + 1) : a === 1 ? (dx * k + (box.x + 1) * z) / box.x
      : a === 2 ? (dy * k + box.y * z) / (box.y + 1) : (dy * k + (box.y + 1) * z) / box.y
    for (let s = 0; s < steps; s++) {
      const k = scales[s], was = [...now], met = now.map((w) => w >= full)
      for (const level of levels) for (let i = 0; i < n; i++) {
        if (met[i] || now[i] >= level) continue
        let room = Math.min(level, most[i][s])
        if (room < level) met[i] = true
        for (const { j, dx, dy, end } of next[i]) {
          if (s > end) continue
          let best = 0
          // On a side where they were clear a step ago as well: then they are in between too.
          for (let a = 0; a < 4; a++) {
            const r = side(a, dx, dy, k, now[j])
            if (r > best && (!s || side(a, dx, dy, scales[s - 1], was[j]) >= was[i] - 1e-6)) best = r
          }
          if (best < room) { room = best; met[i] = true }
          if (room <= now[i]) break
        }
        now[i] = Math.max(now[i], room)
      }
      now.forEach((w, i) => sizes[i].push(under[i][s] ? 0 : w))
    }
    all.forEach((p, i) => {
      // Big enough for its name.
      const from = sizes[i].findIndex((w) => w >= full * 0.6)
      pictures.set(p, { box: scaled(box, full), from: from < 0 ? steps : from, sizes: sizes[i] })
      taken.push({ place: p, box, sizes: sizes[i], reach: full, there: 0 })
    })
  }
  /** A dot hides under the pictures rather than keep them small. */
  const addDot = (p: Place) => {
    const box = { x: -4, y: -4, w: 8, h: 8 }, from = first(p.from)
    pictures.set(p, { box, from, sizes: scales.map((_, i) => i < from ? smallest(p, floor) : 8) })
    taken.push({ place: p, box, reach: 4, there: from })
  }
  /** Scenery shows only where there is room for all of it. */
  const addScenery = (p: Place) => {
    if (!p.art) return
    const size = pictureSize(p, floor), whole = scaled(box, size), from = clear(p, whole, first(p.from))
    pictures.set(p, { box: whole, from, sizes: scales.map(() => size) })
    taken.push({ place: p, box: whole, reach: reach(whole), there: from })
  }
  const addLabel = (p: Place) => {
    const { w, h } = size(p), box = (x: number, y: number): Box => ({ x: x - w / 2, y: y - h / 2, w, h }), under = pictures.get(p)?.from ?? 0
    // Under a picture, clear of its foot full grown; beside a dot, or beside or over the picture that hides it; a region's about its middle.
    const edge = (floor < 0.1 ? 73 : 94) / 2 + 4
    const choices = p.sort === 'landmark' ? [box(0, 8 + h / 2)]
      : p.sort === 'city' ? [box(7 + w / 2, 0), box(-7 - w / 2, 0), box(0, 6 + h / 2), box(0, -6 - h / 2), box(edge + w / 2, 0), box(-edge - w / 2, 0), box(0, -2 * edge - h / 2)]
      : p.sort === 'region' || p.sort === 'area' ? [box(0, 0), box(0, 34), box(0, -34), box(44, 0), box(-44, 0)]
      : p.art ? [box(0, 5 + h / 2)] : [box(0, 12), box(0, -12)]
    // The first place that is nearly as early as the best.
    // Away from its dot or its land's middle only from closer by: from afar it would name another place.
    const ends = choices.map((b, i) => clear(p, b, p.sort === 'landmark' ? under : Math.max(under, first(p.sort === 'city' && i > 3 ? 2 : p.sort === 'region' && i ? 0.15 : p.from)))), best = Math.min(...ends)
    const i = ends.findIndex((e) => e <= best + 1)
    labels.set(p, { box: choices[i], from: ends[i] })
    taken.push({ place: p, box: choices[i], reach: reach(choices[i]), there: ends[i] })
  }
  // The regions' names first, to find one's way by from afar. Then pictures; the other names take the room they leave, cities'
  // first and areas' last.
  for (const p of sorted) if (p.sort === 'region') addLabel(p)
  growPictures(sorted.filter((p) => p.sort === 'landmark'))
  for (const p of sorted) if (p.sort === 'city') addDot(p)
  for (const p of sorted) if (p.sort === 'city') addLabel(p)
  for (const p of sorted) if (p.sort === 'landmark') addLabel(p)
  for (const p of sorted) if (p.sort === 'nature') { addScenery(p); addLabel(p) }
  for (const p of sorted) if (p.sort === 'area') addLabel(p)
  const scale = (i: number) => i < steps ? scales[i] : Infinity
  return sorted.map((place) => {
    const picture = pictures.get(place), label = labels.get(place)!
    return { place, picture: picture?.box, pictureFrom: picture ? scale(picture.from) : Infinity, label: label.box, labelFrom: scale(label.from), sizes: picture?.sizes ?? [] }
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
  console.assert(PLACES.every((p) => p.sort !== 'city' || (areaAt(p.at)?.zh ?? p.zh) === p.zh), 'a city is in its own area')
  console.assert(searchPlaces('').length === PLACES.length && searchPlaces('dai ly').some((p) => p.id === 'CN-YN Dali'), 'everything is listed, areas too')
  console.assert(inside(byId.get('CN-SC Ngawa')!).some((p) => p.id === 'jiuzhaigou'), 'what is in an area')
  console.assert(new Set(PLACES.map((p) => p.id)).size === PLACES.length && PLACES.every((p) => p.sort === 'nature' || p.region), 'ids are unique; places are in regions')
  const size = (p: Place) => ({ w: Math.max(p.zh.length * 14, p.vi.length * 6), h: 28 })
  for (const only of [...KINDS, null]) {
    const places = shown(new Set(KINDS.filter((k) => k !== only)))
    console.assert(places.every((p) => groupOf(p) === only) && !!places.length === !!only && arrange(places, 0.07, size).length === places.length, `the map with ${only ?? 'nothing'} only`)
  }
  console.assert(shown(new Set()).every((p) => p.zh !== '杭州' || p.sort === 'city') && shown(new Set<Kind>(['cities'])).filter((p) => p.sort === 'area').length === LAND.areas.length, 'an area has its name when its city is hidden')
  console.assert(PLACES.every((p) => !p.art || ART[p.art]), 'every picture is drawn')
  for (const floor of [0.07, 0.17]) {
    const spots = arrange(PLACES, floor, size)
    console.assert(spots.every((s) => s.place.sort !== 'landmark' || (s.pictureFrom < CLOSEST && s.labelFrom < CLOSEST)), 'each landmark and its name can be reached by zooming in')
    console.assert(spots.every((s) => s.sizes.every((w, i) => !i || !w || w >= s.sizes[i - 1])), 'no picture shrinks as the map grows, but under a name')
    for (const k of [floor, 0.1234, 0.5, 2].filter((k) => k >= floor)) {
      // What is drawn: the smallest pictures may cover each other, but nothing else.
      const boxes = spots.flatMap((s) => {
        if (k >= s.place.until) return []
        const at = (b: Box) => ({ id: s.place.id, x: s.place.at.x * k + b.x + 0.3, y: s.place.at.y * k + b.y + 0.3, w: b.w - 0.6, h: b.h - 0.6 })
        const picture = s.place.sort === 'city' || (s.place.sort === 'nature' && s.pictureFrom > k) ? undefined : pictureAt(s, k, floor)
        return [...picture && picture.box.w >= smallest(s.place, floor) ? [{ ...at(picture.box), name: false, small: !picture.whole }] : [], ...s.labelFrom <= k ? [{ ...at(s.label), name: true, small: false }] : []]
      })
      boxes.forEach((a, i) => { for (let j = i + 1; j < boxes.length; j++) {
        const b = boxes[j]
        if (a.id === b.id || (a.small && b.small)) continue
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) console.assert(false, `${a.id} and ${b.id} meet at ${k}`)
      } })
    }
  }
}
