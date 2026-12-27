import { ellipse, G, type Pt } from '@/lib/gfx'
import * as Flat from './flat'
import { ball, blink, box, cells, han, key, mascot, mirrored, P, since, type Kit } from './pixels'

/*
 * The four seasons' scenes (iOS App/Views/SeasonScenes.swift). Each is worked out from the clock `t` and the `taps`;
 * they may draw above their frame.
 */

const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, PI = Math.PI
const rad = (d: number) => (d * PI) / 180
const mod = (a: number, b: number) => ((a % b) + b) % b

// 春: a swallow kite on its string. It swoops to wherever is tapped, and a flower comes up below.

const KITE = mirrored(['......rr', '......we', 'rr...rrr', 'yrrrrrry', '.yyrrryy', '...yrrry', '.....rry', '....rrr.', '...rr...', '..rr....'])
const PETALS = [0xff8fb1, 0xffc83d, 0x9a7ad8, 0xff7a6b, 0x7cc4ff]

function flower(g: G, x: number, ground: number, h: number, t: number, n: number, grown: number) {
  if (grown <= 0) return
  const top = ground - h * grown, nod = sin(t * 1.4) * 1.5, s = 4 * min(1, grown) * (h > 12 ? 1 : 0.75)
  box(g, x - 1, top, 2.5, ground - top, 0x5aa84e)
  if (P.flat) return Flat.blossom(g, x + nod, top, s * 1.75, n)
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) box(g, x + nod + dx * s - s / 2, top + dy * s - s / 2, s + 0.3, s + 0.3, n)
  box(g, x + nod - s / 2, top - s / 2, s, s, 0xfff2b8)
}

export const spring: Kit = {
  id: 'spring', name: 'Spring', note: '春天 · Fly a kite',
  label: () => ['Mascot flying a kite', 'Sends the kite there and plants a flower'],
  rest: () => 0.3, fall: { count: 30, size: [6, 4], colors: [0xff9dbb, 0xffc4d6] },
  scene(g, width, height, t, taps) {
    const ground = height - 10, mid = width / 2, me = max(48, mid - 104)
    // A cherry tree in flower, leaning in from the right.
    const tree = width - max(34, width * 0.1), sway = sin(t * 0.8) * 2
    if (P.flat) g.copy().translate(tree, ground).shape('M-9 1Q-3 -20 -7 -46L-20 -64L-14 -67L-3 -54L6 -72L12 -69L4 -46Q3 -20 9 1Z', 0x8a5a38)
    else for (let i = 0; i < 8; i++) box(g, tree - 5 + Math.floor(i / 3) * -2, ground - (i + 1) * 8, 11 - Math.floor(i / 3), 8.4, i % 3 === 1 ? 0x7a4a2c : 0x8a5a38)
    for (const [x, y, r] of [[-32, -76, 17], [24, -80, 19], [-4, -66, 17], [-20, -96, 20], [12, -104, 21]]) ball(g, tree + x + sway * (-y / 80), ground + y, r, 0xffc4d6, 0xf79bb8)
    for (let i = 0; i < 9; i++) box(g, tree - 42 + ((i * 29) % 78) + sway, ground - 62 - ((i * 17) % 52), 4, 4, 0xffe4ec)

    // Grass, and what has been planted in it.
    if (P.flat) Flat.strip(g, width, ground + 9, 0x7cc46a, (x) => ground + 1 - sin(x * 0.03) * 1.5); else box(g, 0, ground, width, 5, 0x7cc46a)
    for (let i = 0; i < Math.floor(width / 13); i++) {
      const h = 4 + ((i * 7) % 6)
      if (P.flat) {
        const x = i * 13 + ((i * i) % 5), tip = x + sin(t * 1.5 + i) * 2 + ((i % 3) - 1) * 3, p = new Path2D()
        p.moveTo(x - 2, ground + 2); p.quadraticCurveTo(x - 1.5, ground - h * 0.6, tip, ground - h - 3)
        p.quadraticCurveTo(x + 1.5, ground - h * 0.4, x + 2, ground + 2); p.closePath()
        g.fill(p, i % 3 === 0 ? 0x5aa84e : 0x7cc46a)
        continue
      }
      box(g, i * 13 + ((i * i) % 5) + sin(t * 1.5 + i) * 1.2, ground - h, 3, h, i % 3 === 0 ? 0x5aa84e : 0x7cc46a)
    }
    for (let i = 0; i < 5; i++) flower(g, width * (0.08 + 0.19 * i), ground, 9, t + i, PETALS[i], 1)
    taps.recent.forEach((tap, i) => {
      const n = taps.count - taps.recent.length + i
      flower(g, tap.at.x, ground, 18 + ((n * 7) % 14), t + n, PETALS[n % PETALS.length], key(tap.ago, [[0.5, 0], [1, 1.2], [1.2, 1]]))
    })

    // The kite goes from tap to tap, with a turn on the way, and never hangs still.
    let at: Pt = { x: mid + 26, y: 8 }, speed = 0
    taps.recent.forEach((tap, i) => {
      const spent = tap.ago - (i + 1 < taps.recent.length ? taps.recent[i + 1].ago : 0), p = key(spent, [[0, 0], [1.1, 1]])
      const to = { x: min(width - 34, max(34, tap.at.x)), y: min(ground - 64, tap.at.y - 26) }
      const turn = spent < 1.1 ? p * 2 * PI : 0
      speed = spent < 1.1 ? ((to.x - at.x) * 4 * p * (1 - p)) / 90 : 0
      at = { x: at.x + (to.x - at.x) * p + sin(turn) * 20, y: at.y + (to.y - at.y) * p - (1 - cos(turn)) * 12 }
    })
    at = { x: at.x + sin(t * 0.7) * 12, y: at.y + sin(t * 1.3) * 6 }

    const ago = since(taps), tug = ago < 1.1 ? sin(ago * 9) * 0.5 : 0
    const hand = { x: 10, y: 74 + sin(t * 2) * 6 }, grip = !P.flat ? { x: me + 50 - hand.x / 2, y: ground - 80 + hand.y / 2 } : { x: me + 39, y: ground - 24 }
    const string = new Path2D()
    string.moveTo(grip.x, grip.y)
    string.quadraticCurveTo((grip.x + at.x) / 2, max(grip.y, at.y) - 4 + sin(t * 1.6) * 4, at.x, at.y + 6)
    g.stroke(string, 0x9aa3b2, 1.5)

    const tilt = sin(t * 1.1) * 7 + speed * 26
    for (const side of [-1, 1]) for (let k = 0; k < 11; k++) {
      box(g, at.x + side * (12 - k * 0.4) + sin(t * 6 - k * 0.6) * (1 + k * 0.7) - speed * k * 4 - tilt * 0.25, at.y + 16 + k * 4.5, 4, 5, k % 2 === 0 ? 0xffc83d : 0xd8433a)
    }
    cells(g.copy().translate(at.x, at.y).rotate(rad(tilt)), KITE, -28, -17, 3.5, Flat.kite)
    // Mirrored, so its hand is on the kite's side.
    mascot(g, me - 50, ground, { rise: tug, lean: tug, turn: -1, tilt: -3, hand, happy: ago < 1.8, blink: blink(t) })
  },
}

// 夏: afloat in a swimming ring, in sunglasses. A tap sends the mascot flying out of the water for a trick and a splash.

const FISH = ['...oo.....', 'o.oooooo..', 'oooyoooeo.', 'oooyoooooo', 'o.ooooooo.', '...oo.....']
export const CLOUD = ['....wwww......', '..wwwwwwww.ww.', '.wwwwwwwwwwwww', '.ssssssssssss.']
const UP = 0.2, DOWN = 1.25

export const summer: Kit = {
  id: 'summer', name: 'Summer', note: '夏天 · Tricks in the sea',
  label: () => ['Mascot in a swimming ring', 'Does a trick out of the water'],
  rest: () => 1.3, fall: { count: 16, size: [5, 5], colors: [0x7cc4ff, 0x9ad4f7], round: true, up: true },
  scene(g, width, height, t, taps) {
    const sea = height - 40, mid = width / 2, s = since(taps)
    // The sun, its rays turning.
    const sun = { x: width - 56, y: 26 }
    for (let i = 0; i < 10; i++) box(g.copy().translate(sun.x + 2, sun.y + 2).rotate(rad(i * 36 + t * 12)), -2.5, -34 - sin(t * 3 + i) * 2, 5, 9, 0xffc83d)
    ball(g, sun.x, sun.y, 19, 0xffd95a, 0xffc83d)
    for (const [x, y, v] of [[0.12, 12, 5], [0.55, -14, 8]]) {
      const span = width + 80
      cells(g, CLOUD, mod(width * x + t * v, span) - 60, y, 3.4, Flat.cloud)
    }
    // A sandbank with a palm.
    const palm = max(26, mid - 142)
    if (P.flat) {
      g.oval(palm, sea + 2, 46, 17, 0xeccb7a); g.oval(palm - 4, sea, 36, 13, 0xf6dd9a)
      for (const [n, w] of [[0x84582e, 9], [0x9a6a3a, 5]]) {
        const p = new Path2D(); p.moveTo(palm + 3, sea - 12); p.quadraticCurveTo(palm + 5, sea - 46, palm + 20, sea - 68)
        g.stroke(p, n, w, { cap: 'round' })
      }
    } else {
      for (let i = 0; i < 5; i++) box(g, palm - 40 + i * i * 1.6, sea - 2 - i * 3, 80 - i * i * 3.2, 3.4, i > 2 ? 0xf6dd9a : 0xeccb7a)
      for (let i = 0; i < 9; i++) box(g, palm + i * i * 0.22, sea - 14 - (i + 1) * 6, 7, 6.4, i % 2 === 0 ? 0x9a6a3a : 0x84582e)
    }
    const crown = { x: palm + 20, y: sea - 68 }
    const fronds = P.flat ? [-3.0, -0.12, -2.5, -0.65, -1.95, -1.2] : [-2.95, -2.3, -1.4, -0.7, -0.1]
    fronds.forEach((a, k) => {
      if (P.flat) {
        const spine = Array.from({ length: 9 }, (_, d) => {
          const bend = d * d * 0.42 + sin(t * 1.3 + k) * d * 0.25
          return { x: crown.x + cos(a) * d * 4.6, y: crown.y + 2 + sin(a) * d * 3.2 + bend }
        })
        g.fill(Flat.blade(spine, 12), k % 2 === 0 ? 0x4f9a4a : 0x6bb85e)
        return
      }
      for (let d = 1; d <= 8; d++) {
        const bend = d * d * 0.42 + sin(t * 1.3 + k) * d * 0.25
        box(g, crown.x + cos(a) * d * 4.4 - 3, crown.y + sin(a) * d * 3.2 + bend, 6, 5, d % 2 === 0 ? 0x4f9a4a : 0x6bb85e)
      }
    })
    for (const dx of [-5, 3]) box(g, crown.x + dx, crown.y + 3, 6, 6, 0x7a4a2c)

    // A fish leaps by now and then, in its own time.
    const q = (t % 5.5) / 1.3
    if (q < 1) {
      const f = g.copy().clip(`M0 -100h${width}v${sea + 100}h-${width}Z`)
      f.translate(mid + 88 + q * 62, sea + 14 - sin(PI * q) * 52).rotate(rad(-50 + q * 100))
      cells(f, FISH, -15, -9, 3, Flat.fish)
    }

    // Down, up and over, and back in: a flip, a spin, or a flip the other way.
    const p = min(1, max(0, (s - UP) / (DOWN - UP))), flying = p > 0 && p < 1, trick = taps.count % 3
    const bob = sin(t * 2) * 2.5
    const y = flying ? sin(PI * p) * 100 : key(s, [[0, 0], [UP, -12], [UP + 0.01, 0], [DOWN, 0], [DOWN + 0.15, -18], [DOWN + 0.5, 6], [DOWN + 0.8, 0]])
    mascot(g, mid - 50, sea + (P.flat ? 6 : 14) - y - (flying ? 0 : bob), {
      rise: flying ? 0.5 : 0, turn: flying && trick === 0 ? cos(p * 4 * PI) : 1,
      tilt: flying ? (trick === 0 ? 0 : trick === 1 ? -360 : 360) * p : sin(t * 1.4) * 4, flying: true, waving: s > DOWN + 0.3 && s < DOWN + 1.8, cool: true,
      dress: (m) => {
        // The ring, under the arms.
        if (P.flat) return Flat.ring(m, 136)
        const top = 122
        for (let i = 0; i < 8; i++) box(m, 20 + i * 20, top + (i === 0 || i === 7 ? 4 : 0), 20.5, i === 0 || i === 7 ? 16 : 24, i % 2 === 0 ? 0xff6b6b : 0xffffff)
        box(m, 26, top + 18, 148, 5, 0xd8433a, 0.35)
      },
    })

    // A beach ball, thrown up by the wave it makes.
    const after = s - DOWN, toss = after > 0.1 && after < 0.9 ? sin((PI * (after - 0.1)) / 0.8) * 34 : 0
    const b = g.copy().translate(mid + 78, sea - 6 - toss - sin(t * 2 + 1) * 2).rotate(rad(sin(t) * 14 + toss * 6))
    if (P.flat) Flat.beachBall(b, 14)
    else { ball(b, -2, -2, 13, 0xffffff, 0xdfe6ee); box(b, -4, -14, 8, 27, 0x1cb0f6); box(b, -14, -4, 27, 7, 0xffc83d) }

    // The sea, over whatever floats in it.
    if (P.flat) {
      Flat.strip(g, width, height, 0x9ad4f7, (x) => sea - 2 + sin(x * 0.1 - t * 1.6) * 2)
      Flat.strip(g, width, height, 0x4aa8e0, (x) => sea + 2 + sin(x * 0.1 - t * 1.6) * 2)
      Flat.strip(g, width, height, 0x3c97d2, (x) => sea + 20 + sin(x * 0.07 - t * 1.1 + 2) * 2.5)
    } else box(g, 0, sea, width, height - sea, 0x4aa8e0)
    const cols = Math.floor(width / 26) + 2
    for (let row = P.flat ? 1 : 0; row < 5; row++) for (let i = 0; i < cols; i++) {
      const x = mod(i * 26 + row * 11 + t * (6 + row * 3), cols * 26) - 26
      box(g, x, sea + row * 8 + (row === 0 ? -2 : (i % 2) * 2), row === 0 ? 17 : 13, 3, row === 0 ? 0x9ad4f7 : 0x7cc4ff)
    }
    // Rings where it goes in, and the splash itself, twice: out and in.
    for (const [at, high] of [[UP, 34], [DOWN, 78]]) {
      if (!(s > at && s < at + 0.95)) continue
      const q = (s - at) / 0.95
      for (let i = 0; i < 18; i++) {
        const side = (i / 17) * 2 - 1, rise = high * (1 - side * side * 0.7) * (0.6 + ((i * 7) % 5) * 0.12)
        const y = sea - sin(PI * min(1, q * 1.1)) * rise
        if (y < sea) box(g, mid + side * (26 + 62 * q) - 3, y, 6, 6, i % 3 === 0 ? 0xb7dcf6 : 0x7cc4ff, 1 - q * 0.4)
      }
      for (const side of [-1, 1]) box(g, mid + side * (30 + 90 * q) - 14, sea + 6, 28, 3, 0xd6effd, 1 - q)
    }
  },
}

// 秋: three heaps of leaves, and the mascot in one of them. Tap a heap and it burrows across and bursts out of that one.

const LEAVES = [0xf08a24, 0xd8433a, 0xffc83d, 0xc9651a, 0xe9a23b, 0x9a5a2a]
const LEAF = ['...o...', '.o.O.o.', 'oooOooo', '.ooOoo.', '..oOo..', '...n...']
const BURST = 0.85

function mound(g: G, x: number, ground: number, wide: number, tall: number, seed: number, shake: number) {
  if (P.flat) return Flat.heap(g, x, ground, wide, tall, seed, shake)
  const rows = max(2, Math.floor(tall / 6))
  for (let j = 0; j < rows; j++) {
    const k = j / rows, half = wide * Math.sqrt(1 - k * k), n = Math.floor(half / 4)
    for (let i = 0; i < n; i++) {
      const mix = (i * 7 + j * 13 + seed + i * j * 3) % 17
      box(g, x - half + (i * half * 2) / n + (mix % 3) - 1 + shake * k * (j % 2 === 0 ? 1 : -1), ground - (j + 1) * tall / rows - (mix % 2) * 2, 10, tall / rows + 2.5, LEAVES[mix % LEAVES.length])
    }
  }
}

export const autumn: Kit = {
  id: 'autumn', name: 'Autumn', note: '秋天 · Hide in the leaves',
  label: () => ['Mascot in a heap of leaves', 'Moves it to another heap'],
  rest: () => 0.95, fall: { count: 24, size: [8, 6], colors: [0xf08a24, 0xd8433a, 0xffc83d, 0xc9651a] },
  scene(g, width, height, t, taps) {
    const ground = height - 10, mid = width / 2, gap = min(130, width / 2 - 62), s = since(taps)
    const heaps = [mid - gap, mid, mid + gap]
    const heapAt = (tap: Pt) => [0, 1, 2].reduce((a, b) => (abs(heaps[b] - tap.x) < abs(heaps[a] - tap.x) ? b : a))
    const lastTap = taps.recent.at(-1), before = taps.recent.at(-2)
    const here = lastTap ? heapAt(lastTap.at) : 1, last = before ? heapAt(before.at) : 1

    // A tree at each edge, turning.
    for (const [x, flip] of [[8, 1], [width - 8, -1]]) {
      if (P.flat) g.copy().translate(x, ground).scale(flip, 1).shape('M-11 1Q-4 -30 -6 -70L-14 -94L-7 -96L2 -78L22 -98L27 -93L8 -66Q6 -30 11 1Z', 0x855530)
      else for (let i = 0; i < 12; i++) box(g, x - 7 + Math.floor(i / 4) * 2 * flip, ground - (i + 1) * 8, 13 - Math.floor(i / 4) * 2, 8.4, i % 4 === 1 ? 0x6f4526 : 0x855530)
      ;[[-8, -98, 22], [26, -92, 18], [12, -118, 23], [40, -114, 15]].forEach(([dx, dy, r], k) => {
        ball(g, x + dx * flip + sin(t * 0.9 + k) * 2, ground + dy, r, k % 2 === 0 ? 0xf0a030 : 0xe8842c, 0xc9651a)
      })
    }
    if (P.flat) Flat.strip(g, width, ground + 9, 0xc99a5c, (x) => ground - sin(x * 0.03)); else box(g, 0, ground, width, 4, 0xc99a5c)

    // Ducks down, goes across under a moving bump, and up it comes.
    const out = s > BURST, x = heaps[out || (s > 0.25 && here === last) ? here : last]
    const full = P.flat ? 36 : 27
    const tall = out ? key(s, [[BURST, -50], [BURST + 0.22, full + 40], [BURST + 0.5, full - 8], [BURST + 0.7, full]]) : key(s, [[0, full], [0.22, -50]])
    if (out || s < 0.25) {
      const c = g.copy().clip(`M${x - 80} -100h160v${ground + 100}h-160Z`)
      mascot(c, x - 50, ground - tall - sin(t * 2) * 1.5, {
        tilt: sin(t * 1.7) * 4, flying: true, waving: s < BURST + 2, happy: s < BURST + 2, blink: blink(t),
        dress: (m) => cells(m, LEAF, 88, P.flat ? 10 : 30, 6, Flat.maple(0xe8842c)),
      })
    } else if (here !== last) {
      const p = key(s, [[0.22, 0], [BURST, 1]])
      mound(g, heaps[last] + (heaps[here] - heaps[last]) * p, ground, 24, 20 + sin(s * 30) * 3, Math.floor(s * 14), 0)
    }
    heaps.forEach((hx, i) => {
      // The one it's leaving rustles, then the one it's about to leave from.
      const stir = (s < 0.4 && i === last) || (s > BURST - 0.35 && s < BURST + 0.5 && i === here) ? sin(s * 40) * 2.5 : 0
      const puff = i === here ? key(s, [[BURST - 0.2, 1], [BURST, 0.78], [BURST + 0.2, 1.12], [BURST + 0.4, 1]]) : 1
      mound(g, hx, ground, 50, 42 * puff, i * 31, stir)
    })
    // Leaves thrown up come rocking down.
    if (s > BURST && s < BURST + 2.4) {
      const q = s - BURST
      for (let i = 0; i < 22; i++) {
        const a = i * 0.61, fly = 1 - Math.exp(-q * 3.2), y = ground - 40 - (30 + ((i * 13) % 60)) * 1.5 * fly + q * q * 34
        if (y >= ground) continue
        const l = g.copy().translate(heaps[here] + cos(a) * (24 + ((i * 7) % 50)) * 1.5 * fly + sin(q * 4 + a) * 7, y).rotate(rad(sin(q * 4 + a) * 50 + a * 60))
        if (P.flat) { Flat.fallen(l.scale(0.6), LEAVES[i % 5]); continue }
        box(l, -4, -3, 8, 6, LEAVES[i % LEAVES.length]); box(l, 4, -1, 3, 2, 0x9a5a2a)
      }
    }
  },
}

// 冬: the mascot lives in a snow globe. A tap shakes it: head over heels, a blizzard, and it settles on another view.

export const PINE = mirrored(['.....w', '....wg', '....gg', '...wwg', '...ggG', '..ggGg', '..wwgg', '.wgggG', '.gggGg', 'wwgggg', 'ggGggG', '.....n', '.....n'])
export const HOUSE = mirrored(['.....ww', '....www', '...wwww', '..wwwww', '.wwwwww', 'wwwwwww', '.nnnnnn', '.nyynnn', '.nyynRR', '.nnnnRR', '.nnnnRR'])
const LAMP = mirrored(['..w', '.kk', 'kyy', 'kyy', 'kyy', '.kk', '..k', '..k', '..k', '..k', '..k', '..k', '.kk'])

export const winter: Kit = {
  id: 'winter', name: 'Winter', note: '冬天 · Shake the snow globe',
  label: () => ['Mascot in a snow globe', 'Shakes the globe'],
  rest: () => 0.5, fall: { count: 60, size: [3, 3], colors: [0x9aa6b8], round: true },
  scene(g0, width, height, t, taps) {
    const ground = height - 10, mid = width / 2, s = since(taps), r = 66, center = { x: mid, y: ground - 82 }
    // Pines out in the snow.
    for (const [dx, cell] of [[-150, 5], [-104, 3.6], [106, 4], [152, 5.4]]) if (abs(dx) < mid + 20) cells(g0, PINE, mid + dx - 6 * cell, ground - 13 * cell, cell, Flat.pine)
    if (P.flat) Flat.drifts(g0, width, ground)
    else for (let i = 0; i < Math.floor(width / 20) + 1; i++) { box(g0, i * 20, ground - ((i * 5) % 3) * 2, 20.4, 10, 0xeaf4fb); box(g0, i * 20, ground + 6, 20.4, 4, 0xb7d0ee) }

    const rattle = Math.exp(-s * 2.6), wild = Math.exp(-s * 0.75)
    const g = g0.copy().translate(mid + sin(s * 24) * rattle * 12, ground - abs(sin(s * 12)) * rattle * 14).rotate(rad(sin(s * 24 + 1) * rattle * 13)).translate(-mid, -ground)

    // The world inside, seen through the glass.
    const glass = ellipse(center.x - r, center.y - r, r * 2, r * 2), floor = center.y + 38
    const w = g.copy().clip(glass)
    box(w, center.x - r, center.y - r, r * 2, r * 2, 0x8cc3ee)
    box(w, center.x - r, center.y - 12, r * 2, 60, 0xb4daf5)
    // Changed while the snow hides it.
    switch ((taps.count + (s < 0.35 ? 2 : 0)) % 3) {
      case 0: box(w, center.x - 22, floor - 50, 6, 12, 0x9a5a2a); cells(w, HOUSE, center.x - 60, floor - 43, undefined, Flat.house); break
      case 1:
        cells(w, PINE, center.x - 60, floor - 63, 5, Flat.pine)
        for (let i = 0; i < 6; i++) if (Math.floor(t * 2.5 + i) % 3 !== 0) box(w, center.x - 48 + ((i * 17) % 32), floor - 46 + i * 6, 5, 5, [0xffc83d, 0xd8433a, 0x4585e6][i % 3])
        break
      default:
        w.fill(ellipse(center.x - 68, floor - 78, 56, 56), 0xffe08a, 0.4 + 0.08 * sin(t * 6))
        cells(w, LAMP, center.x - 52, floor - 63, 5, Flat.lamp)
    }
    if (P.flat) w.oval(center.x, floor + 28, 88, 31, 0xf4fafe)
    else for (let i = 0; i < 9; i++) { const x = i - 4; box(w, center.x + x * 16 - 8, floor - 2 + x * x * 0.5, 16.4, 60, 0xf4fafe) }

    // Tossed about, then on its feet and a little giddy.
    const tumble = s < 0.9, hop = abs(sin(s * 5.2)) * Math.exp(-s * 1.6) * 40
    const m = w.copy().translate(center.x + 14 + sin(s * 11) * Math.exp(-s * 2) * 18, floor + 6).scale(0.82)
    mascot(m, -50, -hop, {
      tilt: tumble ? key(s, [[0, 0], [0.9, 720]]) : sin(s * 9) * 12 * Math.exp(-(s - 0.9) * 1.4), flying: tumble, waving: s > 2 && s < 3.6, happy: s > 1.6 && s < 4, blink: s < 1.4 || blink(t),
      dress: (d) => {
        if (P.flat) return Flat.scarf(d)
        const y = 120
        box(d, 38, y, 125, 12, 0xd8433a)
        box(d, 122, y + 10, 16, 22, 0xd8433a); box(d, 122, y + 26, 16, 4, 0xffffff)
      },
    })

    for (let i = 0; i < 70; i++) {
      const seed = i * 1.618, fall = (t * (0.07 + (i % 5) * 0.018) + seed) % 1, whirl = s * (7 - (i % 4)) + seed * 4
      // A few flakes always; the rest only while it's stirred up.
      if (!(i < 16 || i / 70 < wild * 1.3)) continue
      const x = sin(seed * 9) * 58 + cos(whirl) * 34 * wild, y = -64 + fall * 116 + sin(whirl) * 38 * wild
      box(w, center.x + x, center.y + y, i % 3 === 0 ? 4 : 3, i % 3 === 0 ? 4 : 3, 0xffffff)
    }

    g.stroke(glass, 0x9cc4e4, 4)
    for (const [x, y, h] of [[-50, -26, 18], [-45, -36, 11], [-38, -44, 7]]) box(g, center.x + x, center.y + y, 5, h, 0xffffff, 0.8)
    if (P.flat) {
      const base = g.copy().translate(mid, ground)
      base.shape('M-42 -27H42Q48 -27 49 -22L56 -5Q58 1 52 1H-52Q-58 1 -56 -5L-49 -22Q-48 -27 -42 -27Z', 0x9a5a2a); base.box(-58, -6, 116, 8, 4, 0x6b3a1c)
    } else [46, 52, 56, 56].forEach((wide, i) => box(g, mid - wide, ground - 26 + i * 6.5, wide * 2, 7, [0x9a5a2a, 0x84492a, 0x84492a, 0x6b3a1c][i]))
    box(g, mid - 15, ground - 23, 30, 20, 0xffc83d)
    han(g, '冬', mid, ground - 13, 17, 0x6b3a1c)
  },
}
