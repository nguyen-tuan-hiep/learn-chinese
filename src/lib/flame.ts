/*
 * The one flame, in the icons' 48 box: plump, with three round-ended tongues, each reaching and swaying in its own time.
 * `t` counts loops (a whole number later it is back where it was); null is the flame at rest. Same as iOS Shared/Design/Flame.swift.
 */
export const FLAME_SECONDS = 1.8
/** The line round the body that rounds its tongues. */
export const FLAME_EDGE = 4

type Point = [number, number]
const wave = (t: number | null, times: number, phase: number) => t === null ? 0 : Math.sin(2 * Math.PI * times * t + phase)
/** A point that goes along with a tip by `k`. */
const at = (x: number, y: number, tip: Point = [0, 0], k = 0): Point => [x + tip[0] * k, y + tip[1] * k]
/** A start, then curves of three points each. */
const path = ([start, ...rest]: Point[]) => `M${start.join(' ')}C${rest.map((p) => p.map((n) => +n.toFixed(2)).join(' ')).join(' ')}Z`

export function flameBody(t: number | null) {
  const main: Point = [1.3 * wave(t, 2, 0) + 0.5 * wave(t, 3, 1), 1.6 * wave(t, 2, 0.6) + 0.6 * wave(t, 1, 2)]
  const left: Point = [0.9 * wave(t, 2, 1.9), 1.9 * wave(t, 2, 2.4) + 0.6 * wave(t, 3, 0)]
  const right: Point = [0.9 * wave(t, 2, 4.1), 1.9 * wave(t, 2, 4.4) + 0.6 * wave(t, 3, 2)]
  return path([at(24, 44),
    at(14.5, 44), at(7.5, 38.6), at(7.5, 30),
    at(7.5, 25, left, 0.3), at(9.6, 22.6, left, 0.6), at(10.4, 17, left, 1),
    at(13, 18.4, left, 0.6), at(14.4, 21.6, left, 0.3), at(16.4, 20.6, left, 0.1),
    at(20, 18.6, main, 0.1), at(18.6, 10.6, main, 0.6), at(23.4, 4.4, main, 1),
    at(26, 9.4, main, 0.6), at(30.4, 12.6, main, 0.3), at(32, 17.6, right, 0.1),
    at(32.7, 19.8, right, 0.3), at(34.6, 17.4, right, 0.6), at(35.4, 13.4, right, 1),
    at(38.4, 18.6, right, 0.6), at(40.5, 24, right, 0.3), at(40.5, 30),
    at(40.5, 38.6), at(33.5, 44), at(24, 44)])
}

/** The drop inside. */
function flameCore(t: number | null) {
  const tip: Point = [0.9 * wave(t, 2, -0.7), 1.5 * wave(t, 2, 0) + 0.5 * wave(t, 3, 1)]
  return path([at(24, 42), at(17, 42), at(12.6, 38.4), at(12.6, 33), at(12.6, 27.4, tip, 0.2), at(19.4, 26, tip, 0.5), at(22.6, 19.4, tip, 1),
    at(25.6, 25, tip, 0.5), at(35.4, 26.6, tip, 0.2), at(35.4, 33), at(35.4, 38.4), at(31, 42), at(24, 42)])
}

const inside = (k: number) => `translate(24 42.5) scale(${k}) translate(-24 -42)`
/** What the flame is painted with, back to front: the darker lower edge, the body, the drop and its heart. Each is filled, and rounded by a line of its own colour. */
export const FLAME_LAYERS = [
  { draw: flameBody, late: 0, width: FLAME_EDGE, move: 'translate(0 2)', lit: 0xe86a00, out: 0x8b99a3 },
  { draw: flameBody, late: 0, width: FLAME_EDGE, move: undefined, lit: 0xff9600, out: 0xaebbc4 },
  { draw: flameCore, late: 0.08, width: 3, move: inside(0.86), lit: 0xffc62b, out: 0xc6d0d6 },
  { draw: flameCore, late: 0.08, width: 3, move: inside(0.5), lit: 0xfff0a8, out: 0xe4ebef },
]
