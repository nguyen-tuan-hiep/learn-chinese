import mapFile from '@/data/explore/map.json?raw'

/**
 * Explore's geography and places, as in the iOS app (ExploreMap.swift, ExplorePlaces.swift); scripts/build-explore.sh brings
 * the data over. On its own: nothing here comes from the course's words or goes to them. Change both apps together.
 */

export interface Point { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }

/** Albers' equal-area cone. In kilometres, x to the right and y down, from 105°E 36°N. */
const RADIUS = 6371.0088, RAD = Math.PI / 180
const N = (Math.sin(25 * RAD) + Math.sin(47 * RAD)) / 2, C = Math.cos(25 * RAD) ** 2 + 2 * N * Math.sin(25 * RAD)
const reach = (lat: number) => RADIUS * Math.sqrt(Math.max(0, C - 2 * N * Math.sin(lat * RAD))) / N
const R0 = reach(36)
export function project(lon: number, lat: number): Point {
  const r = reach(lat), a = N * (lon - 105) * RAD
  return { x: r * Math.sin(a), y: r * Math.cos(a) - R0 }
}

// MARK: The land

/** The same lines simplified for the whole country and for close up. */
interface Detail { land: Path2D; coast: Path2D; borders: Path2D; rivers: Path2D; streams: Path2D; brooks: Path2D }
interface Region { id: string; zh: string; en: string; vi: string; at: Point; land: Path2D; box: Box }
/** A city, prefecture or county inside a province; municipalities, Hong Kong and Macau have none. */
interface Area extends Region { region: string; pinyin: string; type: string }
/** `inner`: the borders between a province's areas. */
export interface Land { whole: Detail; close: Detail; around: Path2D; lakes: Path2D; regions: Region[]; areas: Area[]; inner: Path2D; bounds: Box }

interface MapFile {
  /** `k`: "in" between two regions, "out" the country's edge, "far" other countries', "area" inside a region. `c` whole, `f` close up; thousandths of a degree. */
  arcs: { k: string; c: number[]; f?: number[] }[]
  regions: { id: string; zh: string; en: string; vi: string; at: number[]; rings: number[][] }[]
  areas: { id: string; region: string; zh: string; pinyin: string; en: string; vi: string; type: string; at: number[]; rings: number[][] }[]
  around: number[][]
  rivers: { rank: number; c: number[]; f: number[] }[]
  lakes: { f: number[] }[]
}

const points = (flat: number[]) => Array.from({ length: flat.length >> 1 }, (_, i) => project(flat[2 * i] / 1000, flat[2 * i + 1] / 1000))
const draw = (path: Path2D, line: Point[]) => line.forEach((p, i) => i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y))
/** A ring is a chain of arcs; one written as ~i runs backward. */
const ringOf = (ring: number[], lines: Point[][]) => ring.flatMap((i) => i >= 0 ? lines[i] : [...lines[~i]].reverse())
const close = (path: Path2D, line: Point[]) => { draw(path, line); path.closePath() }
function boxOf(rings: Point[][]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const ring of rings) for (const p of ring) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y) }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

const file: MapFile = JSON.parse(mapFile)
function detail(lines: Point[][], rivers: Point[][]): Detail {
  const d: Detail = { land: new Path2D(), coast: new Path2D(), borders: new Path2D(), rivers: new Path2D(), streams: new Path2D(), brooks: new Path2D() }
  for (const r of file.regions) for (const ring of r.rings) close(d.land, ringOf(ring, lines))
  file.arcs.forEach((arc, i) => { if (arc.k === 'in') draw(d.borders, lines[i]); else if (arc.k === 'out') draw(d.coast, lines[i]) })
  file.rivers.forEach((river, i) => draw(river.rank <= 4 ? d.rivers : river.rank <= 6 ? d.streams : d.brooks, rivers[i]))
  return d
}
/** The closest zoom, in pixels to a kilometre. */
export const CLOSEST = 60

export const LAND: Land = (() => {
  const coarse = file.arcs.map((a) => points(a.c)), fine = file.arcs.map((a) => points(a.f ?? a.c))
  const around = new Path2D(), lakes = new Path2D()
  for (const ring of file.around) close(around, ringOf(ring, coarse))
  for (const lake of file.lakes) close(lakes, points(lake.f))
  const shape = <T extends { at: number[]; rings: number[][] }>({ at, rings, ...names }: T) => {
    const land = new Path2D(), lines = rings.map((ring) => ringOf(ring, fine))
    for (const line of lines) close(land, line)
    return { ...names, at: points(at)[0], land, box: boxOf(lines) }
  }
  const regions = file.regions.map(shape), areas = file.areas.map(shape), inner = new Path2D()
  file.arcs.forEach((arc, i) => { if (arc.k === 'area') draw(inner, fine[i]) })
  return {
    whole: detail(coarse, file.rivers.map((r) => points(r.c))), close: detail(fine, file.rivers.map((r) => points(r.f))),
    around, lakes, regions, areas, inner, bounds: boxOf(regions.map(({ box: b }) => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }])),
  }
})()

const probe = document.createElement('canvas').getContext('2d')!
export const holds = ({ box: b, land }: Region, p: Point) =>
  p.x >= b.x && p.y >= b.y && p.x <= b.x + b.w && p.y <= b.y + b.h && probe.isPointInPath(land, p.x, p.y, 'evenodd')
export const regionAt = (p: Point) => LAND.regions.find((r) => holds(r, p))
export const areaAt = (p: Point) => LAND.areas.find((a) => holds(a, p))

if (import.meta.env.DEV) {
  const a = project(116.397, 39.916), b = project(121.474, 31.23)
  console.assert(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 1068) < 25, 'Beijing to Shanghai')
  console.assert(LAND.regions.every((r) => regionAt(r.at)?.id === r.id), 'a region’s name stands in it')
  console.assert(LAND.areas.length === 353 && LAND.areas.every((a) => areaAt(a.at)?.id === a.id && regionAt(a.at)?.id === a.region), 'an area’s name stands in it')
  // Never on the map as the country's: Woody Island and Itu Aba. Taiwan is not drawn at all.
  for (const [lon, lat] of [[112.34, 16.83], [114.37, 10.38], [120.96, 23.7], [121.5, 25.05]]) {
    const p = project(lon, lat)
    console.assert(!regionAt(p) && !probe.isPointInPath(LAND.around, p.x, p.y), `left out: ${lon}, ${lat}`)
  }
}
