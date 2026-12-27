import { ellipse, rect, star, type G } from '@/lib/gfx'
import { paintMascot, pixelMascot } from '@/components/mascot/mascots'
import * as Flat from './flat'
import { blink as blinking, box, CELL as cell, cells, key, P, since as ago, type Kit, type Taps } from './pixels'
import { HOUSE, PINE } from './seasons'

/*
 * Christmas, in a Santa hat (iOS App/Views/ChristmasScene.swift): the mascot runs into the snowman, which breaks up and melts
 * into the ice, and goes skating on it (a glide, a jump with a spin, another glide) and stays on its skates; then it builds
 * the snowman again: snow thrown up, three balls dropping into a pile, the hat, the carrot, the buttons.
 */

const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, PI = Math.PI
const rad = (d: number) => (d * PI) / 180

// The snowman in 4-point cells: k hat, r its band, w snow, s snow in shade, e coal, o carrot. The hat is the first five rows.
const SNOWMAN = [
  '...kkkkk.....', '...kkkkk.....', '...kkkkk.....', '...rrrrr.....', '.kkkkkkkkk...',
  '...swwww.....', '..swewwew....', '..swwwwoooo..', '..swwwwww....', '...ssww......',
  '..swwwwww....', '.swwwwewww...', '.swwwwwwww...', '.swwwwewww...', '..sswwwww....',
  '.sswwwwwwww..', 'sswwwwwwwwww.', 'sswwwwwwwwww.', 'ssswwwwwwwww.', '.sssswwwwww..',
]
/** The three balls it is made of, cut from it, so nothing changes shape as they land: from which row, bottom one first. */
const BARE = SNOWMAN.map((r) => r.replaceAll('e', 'w'))
const PILE: { row: number; rows: string[] }[] = [
  { row: 13, rows: ['...wwwww.....', ...BARE.slice(14)] },
  { row: 9, rows: BARE.slice(9, 15) },
  { row: 5, rows: [BARE[5], BARE[6], '..swwwwww....', BARE[8], BARE[9]] },
]
const SANTA = [
  '..........rrrrr......', '.......rrrrrrrrr.....', '.....rrrrrrrrrrrrr...', '....rrrrrrrrrRrrrrr..', '...rrrrrrrrrrrRRrrrr.', '..rrrrrrrrrrrrr.Rrrr.',
  '.rrrrrrrrrrrrrrr.....', '.rrrrrrrrrrrrrrr.....', 'wwwwwwwwwwwwwwwww....', 'wwwwwwwwwwwwwwwww....', '.sssssssssssssss.....',
]
/** When the mascot hits the snowman, and when that has melted and the skating starts, in seconds. */
const HIT = 0.46, MELTED = 1.9
/** What a hat does to a crest or a knot. */
const PRESSED = 0.1

interface Pose { rise: number; lean: number; hop: number }

/** What stands on either side: a tree with its lights and presents, and a cottage with a fire in; pines beyond. */
function village(g: G, width: number, ground: number, t: number) {
  const mid = width / 2, tree = mid - 146, house = mid + 100, lights = [0xffc83d, 0xd8433a, 0x4585e6, 0xff8fb1]
  for (let i = 0, far = 212; far < mid + 30; i++, far += 58) {
    const c = i % 2 === 0 ? 4.6 : 3.6
    for (const x of [mid - far, mid + far]) cells(g, PINE, x - 6 * c, ground - 13 * c, c, Flat.pine)
  }
  cells(g, PINE, tree - 39, ground - 84.5, 6.5, Flat.pine)
  const bulbs = [[-4, -66], [6, -56], [-14, -46], [12, -40], [-3, -36], [-22, -27], [20, -23], [4, -22], [-30, -16], [-10, -17], [30, -15]]
  bulbs.forEach(([x, y], i) => box(g, tree + x - 2.5, ground + y, 5, 5, lights[i % 4], sin(t * 2.4 + i * 1.9) > -0.3 ? 1 : 0.35))
  g.fill(ellipse(tree - 17, ground - 105, 34, 34), 0xffe08a, 0.25 + 0.12 * sin(t * 3))
  if (P.flat) g.fill(star(tree, ground - 88, 11), 0xffc83d)
  else { box(g, tree - 2.5, ground - 97, 5, 17, 0xffc83d); box(g, tree - 8.5, ground - 91, 17, 5, 0xffc83d) }
  for (const [x, w, h, paper, ribbon] of [[-44, 18, 14, 0xd8433a, 0xffc83d], [12, 14, 11, 0x4585e6, 0xeaf4fb], [-22, 13, 9, 0xffc83d, 0xd8433a]]) {
    box(g, tree + x, ground - h, w, h, paper)
    box(g, tree + x + w / 2 - 1.5, ground - h - 3, 3, h + 3, ribbon); box(g, tree + x, ground - h + 3, w, 2.5, ribbon)
  }
  // Smoke from the chimney, out of sight behind the top bar.
  for (let i = 0; i < 7; i++) {
    const p = (t * 0.13 + i / 7) % 1, r = 5 + p * 7
    box(g, house + 56 + sin(p * 7 + t * 0.6) * 7 * p - r / 2, ground - 74 - p * 78, r, r, 0xb7c3d2, 0.6 * (1 - p))
  }
  box(g, house + 51, ground - 68, 10, 26, 0xa8604a); box(g, house + 49, ground - 71, 14, 5, 0xeaf4fb)
  cells(g, HOUSE, house, ground - 60.5, 5.5, Flat.house)
  for (let i = 0; i < 7; i++) box(g, house + 6 + i * 10, ground - 27 + (i % 2) * 2, 4, 4, lights[i % 4], sin(t * 3 + i * 2.1) > -0.2 ? 1 : 0.35)
  // Snow all along, and the ice it skates on.
  if (P.flat) { Flat.drifts(g, width, ground); g.oval(mid + 4, ground + 5, 96, 5.5, 0xb4daf5) }
  else {
    for (let i = 0; i < Math.floor(width / 20) + 1; i++) box(g, i * 20, ground - (abs(i * 20 + 10 - mid) < 92 ? 0 : ((i * 5) % 3) * 2), 20.4, 10, 0xeaf4fb)
    box(g, mid - 84, ground + 2, 176, 6, 0xb4daf5)
  }
  for (const x of [-60, -8, 40, 62]) box(g, mid + x, ground + 4, 14, 2, 0xffffff)
}

/** How it stands and how high it is as it runs at the snowman, `s` seconds after the tap. */
const charge = (s: number): Pose => ({
  rise: key(s, [[0, 0], [0.24, -1.3], [0.4, 0.6], [0.52, -0.6], [0.68, 0.6], [0.9, -0.7], [1.05, 0], [MELTED - 0.55, 0], [MELTED - 0.45, -0.8], [MELTED - 0.25, 0.4], [MELTED, 0]]),
  lean: key(s, [[0, 0], [0.24, 1], [0.4, -2], [0.52, -1.6], [0.7, 1.4], [0.95, 0]]),
  hop: key(s, [[0.26, 0], [0.36, 10], [HIT, 0], [0.52, 0], [0.68, 26], [0.85, 0], [MELTED - 0.5, 0], [MELTED - 0.25, 34], [MELTED, 0]]),
})

/** Crouch and push off, glide on one leg, gather, jump with a spin, land low, glide again, and stand. */
const stance = (s: number): Pose => ({
  rise: key(s, [[0.3, 0], [0.5, -1], [0.75, 1.4], [1.7, 1.4], [1.9, 0], [2.1, -1.2], [2.25, 0], [2.8, 0], [2.9, -1.2], [3.15, -1], [3.4, 1.4], [4.4, 1.4], [4.6, 0], [4.8, -0.8], [5.1, 0]]),
  lean: key(s, [[0.3, 0], [0.5, 0.4], [0.75, -2], [1.7, -1.6], [1.9, 0], [3.1, 0.4], [3.4, -2], [4.4, -1.6], [4.6, 0]]),
  hop: key(s, [[2.2, 0], [2.5, 44], [2.8, 0]]),
})

/** A pair of skates (or `one`) under a foot whose sole is at `y` + 10. */
function boots(g: G, x: number, y: number, one = false) {
  for (const dx of one ? [0] : [0, 20]) box(g, x + dx, y, 14, 11, P.flat ? 0xe0483e : 0xe4e2d6)
  box(g, x - 6, y + 13, one ? 26 : 46, 4, 0x9a9a90)
}

/** The Santa hat, in the mascot's box; its bobble swings with `sway` (-1 to 1). */
export function santaHat(g: G, sway = 0) {
  if (P.flat) { Flat.santa(g.about(100, 78, sway * 2.5).translate(50, 14).scale(1.12, 0.95)); return }
  cells(g, SANTA, 48, 24, 6)
  cells(g, ['wwww', 'wwww', '.ww.'], 150, 60 - (sway > 0.4 ? 6 : 0), 6)
}

function skate(g: G, x: number, ground: number, s: number, blink: boolean, skates: boolean, { rise, lean, hop }: Pose) {
  const spin = key(s, [[2.2, 0], [2.8, 2 * PI]]), kick = (s >= 0.62 && s < 1.8) || (s >= 3.27 && s < 4.5)
  // Its edges as it turns: never thinner than half, a mascot has a side too.
  const turned = cos(spin), width = max(0.55, abs(turned))
  // Streaks on the ice, and snow sprayed up behind each push and at the landing.
  if (kick) for (let i = 0; i < 3; i++) {
    const p = (s * 1.6 + i / 3) % 1
    box(g, x + 46 + p * 50, ground, 14 - p * 10, 2, 0x9cc8ff, 1 - p)
  }
  for (const start of [0.5, 2.8, 3.2, 4.75]) {
    if (s <= start || s >= start + 0.55) continue
    const p = (s - start) / 0.55
    for (let i = 0; i < 6; i++) {
      const far = 12 + i * 6, up = 10 + ((i * 7) % 15)
      box(g, x + 78 + far * p, ground - 3 - up * sin(PI * p), 3, 3, 0x9cc8ff, 1 - p * p)
    }
  }
  const m = g.copy().translate(x, ground - 84 - hop / 2).scale(0.5).translate(100, 0).scale(turned < 0 ? -width : width, 1).translate(-100, 0)
  const sway = sin(s * 8) * (s < 5.2 ? 1 : 0)
  if (!P.flat) {
    pixelMascot(m, P.look, { eyes: blink ? { k: 'closed' } : { k: 'open', dx: -4 }, rise: rise - (blink ? 0.3 : 0), lean, kick })
    for (const foot of !skates ? [] : kick ? [48] : [48, 118]) boots(m, foot, 150)
    if (kick) boots(m, 172 + lean * 10, 136 - rise * 10, true)
    m.translate(lean * 10, -rise * 10)
  } else {
    // A flat mascot has no legs to bend: it squashes, stretches and tips onto one skate.
    for (const foot of !skates ? [] : kick ? [60] : [60, 106]) boots(m, foot, 150)
    m.translate(100, 152).rotate(rad(lean * 5)).scale(1 - rise * 0.03, 1 + rise * 0.06).translate(-100, -164)
    if (kick) boots(m, 158, 142, true)
    paintMascot(m, P.look, 'happy', blink, { armL: kick ? 1.4 : 0.3, armR: kick ? 1.4 : 0.3, top: PRESSED })
  }
  santaHat(m, sway)
}

/** Run into, it tips over, loses its hat and breaks up; what is left melts from below into a puddle that runs into the ice. */
function melt(g: G, snowX: number, ground: number, since: number) {
  const s = since - HIT, rows = SNOWMAN.length, sunk = key(s, [[0.12, 0], [0.95, 1]]), tip = key(s, [[0, 0], [0.14, 1], [0.4, 0.8], [0.8, 1.2]])
  // The puddle, wider and wider, then flat into the ice.
  const wide = key(s, [[0.1, 20], [0.8, 46]]), deep = key(s, [[0.1, 0], [0.4, 5], [1, 5], [MELTED - HIT, 0]])
  const c = g.copy().clip(rect(snowX - 90, ground - 230, 220, 230))
  if (P.flat) {
    c.oval(snowX + 22, ground, wide, deep * 1.4, 0xb4daf5)
    // Slush spreading about its foot.
    c.oval(snowX + 22, ground, 18 + sunk * 16, sin(PI * sunk) * 9, 0xf4f9fd)
    const b = c.copy().translate(snowX + 22 - tip * 4, ground + sunk * (rows - 5) * cell).rotate(rad(tip * -13)).scale(1 + sunk * 0.15, 1).translate(-22, -rows * cell)
    cells(b, SNOWMAN.slice(5), 0, 5 * cell, undefined, Flat.snowman(true, 2))
  } else {
    const half = Math.round(wide / cell) * cell
    if (deep > 2) box(c, snowX + 24 - half, ground - cell, half * 2, cell, 0xb4daf5)
    // On the grid: the rows gone into the ground; those just above it run wider, the lowest most; and the higher, the further over.
    const body = SNOWMAN.slice(5), gone = Math.round(sunk * body.length), slush = min(1, sunk * 4)
    const left = body.slice(0, body.length - gone).map((row, y) => {
      const up = body.length - gone - 1 - y, more = up < 4 ? Math.round(slush * [5, 3, 2, 1][up]) : 0
      const a = row.length - row.replace(/^\.+/, '').length, b = row.length - row.replace(/\.+$/, '').length, over = Math.round(tip * up * 0.28)
      return '.'.repeat(max(0, 10 + a - more - over)) + 's'.repeat(more) + row.slice(a, row.length - b) + 'w'.repeat(more)
    })
    cells(c, left, snowX - 10 * cell, ground - left.length * cell)
  }
  // Its hat is knocked off, turns over once, and goes down with the puddle.
  const flown = min(1, max(0, s / 0.75)), sinking = key(s, [[0.8, 0], [1.15, 24]])
  const h = c.copy().translate(snowX + 22 - flown * 34, ground - 60 * (1 - flown * flown) - 44 * 4 * flown * (1 - flown) + sinking).rotate(rad(-360 * flown))
  cells(h, SNOWMAN.slice(0, 5), -22, -20, undefined, Flat.topHat)
  // Lumps of snow fly from where it was hit, and splash down as water.
  if (s <= 0) return
  for (let i = 0; i < 14; i++) {
    const p = s / (0.5 + (i % 4) * 0.09)
    if (p >= 1) continue
    const away = -80 + ((i * 47) % 121), up = 20 + ((i * 29) % 47), from = 18 + ((i * 11) % 36), side = p < 0.7 ? 5 + (i % 3) * 2 : 4
    box(c, snowX + 24 + away * p, ground - from * (1 - p * p) - up * sin(PI * p) - side, side, side, p < 0.7 ? (i % 3 === 0 ? 0xb7d0ee : 0xeaf4fb) : 0x9cc8ff)
  }
}

function snow(g: G, snowX: number, home: number, ground: number, s: number, blink: boolean, skating: Pose) {
  const top = ground - SNOWMAN.length * cell
  // It works close up, then steps back.
  const x = home - key(s, [[0, 14], [4.1, 14], [4.4, 0]])
  // Scoop, throw; fetch the hat from the ground and reach up; stoop for the carrot, then the buttons.
  const bent = key(s, [[0, -1], [0.3, -1.4], [0.5, 1], [0.8, 0], [1.55, 0], [1.75, -1], [2.0, -0.6], [2.3, 1], [2.55, 0.6], [2.75, -1], [2.9, -0.8], [3.1, 0.3], [3.4, -0.4], [3.55, 0], [3.75, -0.5], [3.9, 0], [4.1, 0]])
  const hand = {
    x: key(s, [[0, 10], [0.3, 0], [0.5, 10], [0.9, 24], [1.55, 24], [1.75, 14], [2.3, 0], [2.5, 0], [2.75, 14], [2.9, 14], [3.1, -2], [3.25, -2], [3.4, 12], [3.55, -8], [3.75, 12], [3.9, -8], [4.1, 24]]),
    y: key(s, [[0, 140], [0.3, 146], [0.5, 30], [0.9, 108], [1.55, 108], [1.75, 146], [2.3, 38], [2.5, 38], [2.75, 146], [2.9, 146], [3.1, 72], [3.25, 72], [3.4, 120], [3.55, 94], [3.75, 126], [3.9, 110], [4.1, 108]]),
  }
  // The snow: a ball scooped out of the ground and thrown up, with two smaller ones behind it; they come down one on another.
  if (s < 1.5) {
    const up = 66, balls = P.flat ? [[0, 0.6, 0.95], [17.6, 0.7, 1.1], [33.2, 0.85, 1.3]] : [[0, 0.6, 0.95], [16, 0.7, 1.1], [36, 0.85, 1.3]]
    const c = g.copy().clip(rect(snowX - 20, ground - 200, 100, 200))
    // Behind the first until it has dropped clear, then piled as the snowman is drawn.
    for (const i of s < 0.6 ? [0] : s < 0.8 ? [2, 1, 0] : [0, 1, 2]) {
      const [behind, from, to] = balls[i], p = min(1, max(0, (s - from) / (to - from)))
      const y = s < 0.6 ? key(s, [[0, 38], [0.3, 0], [0.6, -up]]) : (behind - up) * (1 - p * p)
      if (P.flat) Flat.ball(c, snowX + 22, ground - [18, 35.6, 51.2][i] + y, [18.4, 14.4, 10.8][i])
      else cells(c, PILE[i].rows, snowX, top + PILE[i].row * cell + y)
    }
  } else {
    const carrot = s >= 3.15, buttons = s >= 3.9 ? 2 : s >= 3.55 ? 1 : 0
    const rows = SNOWMAN.map((row, y) => {
      const bare = (y === 7 && !carrot) || (y === 11 && buttons < 1) || (y === 13 && buttons < 2)
      return !bare ? row : y === 7 ? '..swwwwww....' : row.replaceAll('e', 'w')
    })
    cells(g, rows.slice(5), snowX, top + 5 * cell, undefined, Flat.snowman(carrot, buttons))
    if (s >= 2.7) cells(g, rows.slice(0, 5), snowX, top, undefined, Flat.topHat)
  }
  // Out of whatever it was doing on the ice, not at once.
  const still = key(s, [[0, 1], [0.25, 0]]), rise = bent + (skating.rise - bent) * still
  const working = s < 4.1, lean = (working ? -bent * 0.3 : 0) * (1 - still) + skating.lean * still
  const m = g.copy().translate(x, ground - 80 - (skating.hop / 2 + 4) * still).scale(0.5)
  if (!P.flat) {
    pixelMascot(m, P.look, { eyes: blink ? { k: 'closed' } : { k: 'open', dx: -4 }, rise: rise - (blink ? 0.4 : 0), lean, hand: working ? hand : undefined })
    m.translate(lean * 10, -(rise - (blink ? 0.4 : 0)) * 10)
  } else {
    m.translate(100, 160).rotate(rad(skating.lean * still * 5)).scale(1 - rise * 0.03, 1 + rise * 0.06).translate(-100, -168)
    // Its arm turns to where the hand would be: down, out, or up.
    paintMascot(m, P.look, working ? 'happy' : 'idle', blink, { armL: working ? min(2.2, max(0.2, (150 - hand.y) / 50)) : 0.15, armR: 0.15, top: PRESSED })
  }
  santaHat(m)
  // The hat, held by its brim, set down askew and then straightened.
  if (s >= 1.75 && s < 2.7) {
    const p = key(s, [[2.0, 0], [2.4, 1]]), held = { x: x + hand.x / 2 - 2, y: ground - 80 + hand.y / 2 }
    const h = g.copy().translate(held.x + (snowX + 22 - held.x) * p, held.y + (top + 20 - held.y) * p)
      .rotate(rad(key(s, [[1.75, 70], [2.0, 50], [2.4, 14], [2.5, 14], [2.7, 0]])))
    cells(h, SNOWMAN.slice(0, 5), -22, -20, undefined, Flat.topHat)
  }
}

export const christmas: Kit = {
  id: 'christmas', name: 'Christmas', note: '圣诞节 · A snowman and skates',
  label: (n) => (n % 2 === 1 ? ['Mascot on ice skates', 'Builds a snowman'] : ['Mascot beside a snowman', 'Goes skating']),
  height: 132,
  // Neither the snowman nor its melting is interrupted.
  rest: (n) => (n % 2 === 1 ? MELTED + 0.5 : 4.5),
  fall: { count: 60, size: [3, 3], colors: [0x9aa6b8], round: true, flakes: 16 },
  scene(g, width, height, t, taps: Taps) {
    const s = ago(taps), skating = taps.count % 2 === 1
    const ground = height - 10, snowX = width / 2 - 72, home = snowX + 50, blink = blinking(t)
    village(g, width, ground, t)
    if (skating) {
      if (s < MELTED) melt(g, snowX, ground, s)
      // It backs off, runs at the snowman and bounces off it, then hops onto its skates as the last of the snow goes.
      const on = s > MELTED - 0.25, x = home + key(s, [[0, 0], [0.26, 14], [0.52, -28], [0.85, 0], [MELTED - 0.5, 0], [MELTED, -14]])
      skate(g, x, ground + (on ? 0 : 4), max(0, s - MELTED), blink || abs(s - HIT - 0.08) < 0.12, on, s < MELTED ? charge(s) : stance(s - MELTED))
    } else {
      // How long it had been skating when it was called back to the snow.
      const prev = taps.recent.at(-2), skated = prev ? prev.ago - s - MELTED : 99
      snow(g, snowX, home, ground, s, blink, stance(skated))
    }
  },
}
