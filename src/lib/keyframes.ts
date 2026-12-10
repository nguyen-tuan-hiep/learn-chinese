/**
 * Keyframe tracks as Rive plays them (the iOS app's `K`): each key's ease shapes the segment that starts at it; before
 * the first key and after the last the value holds. Frames are 60 fps. Shared by the splash and the celebrations.
 */
export type Ease = 'linear' | readonly [number, number, number, number]
export type Key = readonly [frame: number, value: number, ease: Ease]

/** CSS-style cubic-bezier: solve x(s) = t for s, return y(s). */
export function eased(t: number, ease: Ease): number {
  if (ease === 'linear') return t
  const [x1, y1, x2, y2] = ease
  const bez = (s: number, a: number, b: number) => 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s
  let lo = 0, hi = 1, s = t
  for (let i = 0; i < 24; i++) { s = (lo + hi) / 2; if (bez(s, x1, x2) < t) lo = s; else hi = s }
  return bez(s, y1, y2)
}

export function track(f: number, keys: readonly Key[]): number {
  let i = -1
  for (let k = 0; k < keys.length; k++) if (keys[k][0] <= f) i = k
  if (i < 0) return keys[0][1]
  if (i + 1 >= keys.length) return keys[i][1]
  const [f0, v0, ease] = keys[i], [f1, v1] = keys[i + 1]
  return v0 + (v1 - v0) * eased((f - f0) / (f1 - f0), ease)
}

export const io: Ease = [0.42, 0, 0.58, 1], out: Ease = [0.2, 0.8, 0.4, 1]

/** 0 → 1 as `t` crosses [a, b], held outside. */
export const progress = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))
/** A damped spring from 0 to 1 that overshoots once. */
export const springy = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(9 * x))

if (import.meta.env.DEV) {
  console.assert(Math.abs(eased(0.5, io) - 0.5) < 1e-4 && eased(0, io) < 1e-4 && Math.abs(eased(1, io) - 1) < 1e-4, 'ease-in-out is symmetric')
  const keys: Key[] = [[10, 2, 'linear'], [20, 4, 'linear']]
  console.assert(track(0, keys) === 2 && track(15, keys) === 3 && track(30, keys) === 4, 'tracks hold outside their keys')
}
